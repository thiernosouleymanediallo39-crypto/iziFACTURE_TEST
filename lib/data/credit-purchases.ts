import "server-only";
import { getMaketouCart, type MaketouConfig } from "@/lib/maketou";
import type { AdminClient } from "@/lib/supabase/admin";

export type SettleResult = "completed" | "failed" | "pending" | "unavailable";

export interface PurchaseToSettle {
  id: string;
  cartId: string;
  createdAt: string;
}

const HOUR_MS = 3_600_000;
/** Un client peut réessayer un paiement échoué : l'achat reste ouvert 48 h. */
const PAYMENT_WINDOW_MS = 48 * HOUR_MS;
/** Au-delà, un panier introuvable ou incohérent n'est plus revérifié. */
const BROKEN_CART_WINDOW_MS = 72 * HOUR_MS;
const CHECK_INTERVAL_MS = 4_000;

const RECONCILE_BATCH = 40;
const RECONCILE_BUDGET_MS = 50_000;
const RECONCILE_CALL_MS = 8_000;
const MAX_CONSECUTIVE_OUTAGES = 3;

/**
 * Aligne un achat sur l'état réel du panier Maketou et crédite le compte
 * si besoin. Idempotent : seul point de passage du webhook, de la page de
 * retour et de la vérification planifiée.
 */
export async function settleCreditPurchase(
  admin: AdminClient,
  purchase: PurchaseToSettle,
  config: MaketouConfig,
  timeoutMs?: number
): Promise<{ status: SettleResult; code?: string }> {
  const cart = await getMaketouCart(purchase.cartId, config, timeoutMs);
  const age = Date.now() - Date.parse(purchase.createdAt);

  const mismatch =
    cart.ok && cart.purchaseId !== null && cart.purchaseId !== purchase.id;
  if (!cart.ok || mismatch) {
    const code = cart.ok ? "CART_MISMATCH" : cart.code;
    console.error(`[credits] achat ${purchase.id} non vérifié : ${code}`);
    // Une panne ou une clé invalide ne ferme jamais un achat : il est peut-être payé.
    if (
      ["CART_NOT_FOUND", "CART_MISMATCH", "UNKNOWN_STATUS"].includes(code) &&
      age > BROKEN_CART_WINDOW_MS
    ) {
      await markFailed(admin, purchase.id, code);
    }
    return { status: "unavailable", code };
  }

  if (cart.status !== "completed") {
    const expired = age > PAYMENT_WINDOW_MS;
    if (expired) await markFailed(admin, purchase.id, cart.status);
    return {
      status:
        cart.status === "waiting_payment" && !expired ? "pending" : "failed",
    };
  }

  // Maketou ne renvoie pas le montant payé, mais le panier a été créé par notre
  // serveur avec le prix du pack : un panier payé l'a donc été à ce prix.
  const { data, error } = await admin.rpc("complete_credit_purchase", {
    p_purchase_id: purchase.id,
    p_provider_transaction_id: purchase.cartId,
  });
  if (error || (data !== "completed" && data !== "already_completed")) {
    console.error("[credits] complete_credit_purchase:", error?.message ?? data);
    return { status: "unavailable", code: "DATABASE" };
  }
  return { status: "completed" };
}

/**
 * Réserve le droit d'interroger Maketou pour cet achat (une fois toutes les 4 s).
 * La limite de requêtes de Maketou est partagée par tous les clients.
 */
export async function claimPurchaseCheck(
  admin: AdminClient,
  purchaseId: string
): Promise<boolean> {
  const now = Date.now();
  const threshold = new Date(now - CHECK_INTERVAL_MS).toISOString();
  const { data, error } = await admin
    .from("credit_purchases")
    .update({ last_checked_at: new Date(now).toISOString() })
    .eq("id", purchaseId)
    .neq("status", "completed")
    .or(`last_checked_at.is.null,last_checked_at.lt.${threshold}`)
    .select("id");
  if (error) console.error("[credits] claimPurchaseCheck:", error.message);
  return Boolean(data?.length);
}

/**
 * Revérifie les achats en attente : filet de sécurité pour un client qui a payé
 * puis fermé son navigateur, si le webhook s'est aussi perdu.
 */
export async function reconcileCreditPurchases(
  admin: AdminClient,
  config: MaketouConfig
): Promise<{ checked: number; completed: number; stopped: string | null }> {
  const startedAt = Date.now();
  const summary = { checked: 0, completed: 0, stopped: null as string | null };

  const { data, error } = await admin
    .from("credit_purchases")
    .select("id, provider_transaction_id, created_at")
    .eq("status", "pending")
    .not("provider_transaction_id", "is", null)
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(RECONCILE_BATCH);
  if (error) {
    console.error("[credits] reconcile:", error.message);
    return { ...summary, stopped: "DATABASE" };
  }

  let outages = 0;
  for (const row of data) {
    if (!row.provider_transaction_id) continue;
    if (Date.now() - startedAt + RECONCILE_CALL_MS > RECONCILE_BUDGET_MS) {
      return { ...summary, stopped: "BUDGET" };
    }
    if (!(await claimPurchaseCheck(admin, row.id))) continue;

    const { status, code } = await settleCreditPurchase(
      admin,
      {
        id: row.id,
        cartId: row.provider_transaction_id,
        createdAt: row.created_at,
      },
      config,
      RECONCILE_CALL_MS
    );
    summary.checked += 1;
    if (status === "completed") summary.completed += 1;

    if (code === "RATE_LIMITED" || code === "INVALID_API_KEY") {
      return { ...summary, stopped: code };
    }
    outages = code === "OUTAGE" ? outages + 1 : 0;
    if (outages >= MAX_CONSECUTIVE_OUTAGES) {
      return { ...summary, stopped: code ?? null };
    }
  }
  return summary;
}

export async function markFailed(
  admin: AdminClient,
  purchaseId: string,
  reason: string
): Promise<void> {
  const { error } = await admin
    .from("credit_purchases")
    .update({ status: "failed", failure_reason: reason.slice(0, 300) })
    .eq("id", purchaseId)
    .eq("status", "pending");
  if (error) console.error("[credits] markFailed error:", error.message);
}
