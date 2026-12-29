"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolveAppOrigin } from "@/lib/app-origin";
import { CREDIT_PACK_CURRENCY, getOffer } from "@/lib/credits";
import {
  claimPurchaseCheck,
  markFailed,
  settleCreditPurchase,
  type SettleResult,
} from "@/lib/data/credit-purchases";
import { getActiveCompanyId } from "@/lib/data/workspace";
import {
  createMaketouCart,
  getMaketouConfig,
  isMaketouRedirectOrigin,
} from "@/lib/maketou";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, getAuthenticatedUser } from "@/lib/supabase/server";

const SESSION_ERROR = "Session expirée. Veuillez vous reconnecter.";
const UNAVAILABLE_ERROR =
  "Le paiement en ligne n'est pas disponible pour le moment.";

/** Évite qu'un compte ouvre des paniers en boucle. */
const MAX_OPEN_PURCHASES_PER_HOUR = 5;
/** La page de retour attend cette réponse : délai plus court que par défaut. */
const CONFIRM_TIMEOUT_MS = 8_000;

/** Achète un pack de crédits ou un abonnement. */
export async function buyCreditsAction(
  offerId: string
): Promise<{ ok: true; checkoutUrl: string } | { ok: false; error: string }> {
  const [ctx, user] = await Promise.all([
    getActiveCompanyId(),
    getAuthenticatedUser(),
  ]);
  if (!ctx || !user) return { ok: false, error: SESSION_ERROR };

  // Le prix vient toujours du serveur, jamais du navigateur.
  const offer = getOffer(offerId);
  if (!offer) return { ok: false, error: "Cette offre n'existe pas." };

  const admin = createAdminClient();
  const maketou = getMaketouConfig();
  if (!admin || !maketou) {
    console.error(
      "[credits] configuration incomplète : SUPABASE_SECRET_KEY et MAKETOU_* sont requises."
    );
    return { ok: false, error: UNAVAILABLE_ERROR };
  }

  const origin = await resolveAppOrigin();
  if (!isMaketouRedirectOrigin(origin)) {
    return {
      ok: false,
      error:
        "Maketou refuse localhost : ouvrez l'application sur http://localtest.me:3000 pour tester un achat.",
    };
  }

  const { count, error: countError } = await admin
    .from("credit_purchases")
    .select("id", { count: "exact", head: true })
    .eq("company_id", ctx.companyId)
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if (countError) {
    console.error("[credits] count purchases error:", countError.message);
    return { ok: false, error: UNAVAILABLE_ERROR };
  }
  if ((count ?? 0) >= MAX_OPEN_PURCHASES_PER_HOUR) {
    return {
      ok: false,
      error: "Trop d'achats en attente. Réessayez dans une heure.",
    };
  }

  const { data: purchase, error: insertError } = await admin
    .from("credit_purchases")
    .insert({
      company_id: ctx.companyId,
      created_by: ctx.userId,
      pack_id: offer.id,
      credits: offer.credits,
      subscription_days: offer.subscriptionDays,
      amount: offer.amount,
      currency: CREDIT_PACK_CURRENCY,
    })
    .select("id")
    .single();
  if (insertError || !purchase) {
    console.error("[credits] insert purchase error:", insertError?.message);
    return { ok: false, error: UNAVAILABLE_ERROR };
  }

  const payment = await createMaketouCart(
    {
      amount: offer.amount,
      customerEmail: user.email,
      customerName: user.fullName,
      redirectUrl: `${origin}/credits?achat=${purchase.id}`,
      webhookUrl: origin.startsWith("https://")
        ? `${origin}/api/webhooks/maketou`
        : undefined,
      meta: { purchaseId: purchase.id, pack: offer.id },
    },
    maketou
  );
  if (!payment.ok) {
    console.error("[credits] Maketou checkout error:", payment.error);
    await markFailed(admin, purchase.id, payment.error);
    return {
      ok: false,
      error: "Impossible d'ouvrir la page de paiement. Veuillez réessayer.",
    };
  }

  // Sans cet identifiant le paiement ne pourrait pas être rapproché :
  // on ne redirige donc pas l'utilisateur si l'enregistrement échoue.
  const { error: linkError } = await admin
    .from("credit_purchases")
    .update({ provider_transaction_id: payment.cartId })
    .eq("id", purchase.id);
  if (linkError) {
    console.error("[credits] link transaction error:", linkError.message);
    return { ok: false, error: UNAVAILABLE_ERROR };
  }

  return { ok: true, checkoutUrl: payment.checkoutUrl };
}

/** Vérifie un achat auprès de Maketou (retour de paiement, achat en attente). */
export async function confirmCreditPurchaseAction(
  purchaseId: string
): Promise<
  { ok: true; status: SettleResult } | { ok: false; error: string }
> {
  if (!z.uuid().safeParse(purchaseId).success) {
    return { ok: false, error: "Achat introuvable." };
  }
  const ctx = await getActiveCompanyId();
  if (!ctx) return { ok: false, error: SESSION_ERROR };

  // Lecture avec le client utilisateur : la RLS limite à sa propre entreprise.
  const supabase = await createClient();
  const { data: purchase } = await supabase
    .from("credit_purchases")
    .select("id, status, provider_transaction_id, created_at")
    .eq("id", purchaseId)
    .eq("company_id", ctx.companyId)
    .maybeSingle();
  if (!purchase) return { ok: false, error: "Achat introuvable." };
  if (purchase.status === "completed") return { ok: true, status: "completed" };
  if (!purchase.provider_transaction_id) return { ok: true, status: "failed" };

  const admin = createAdminClient();
  const maketou = getMaketouConfig();
  if (!admin || !maketou) return { ok: false, error: UNAVAILABLE_ERROR };

  // Vérifié il y a moins de 4 s (autre onglet, double clic) : on ne conclut rien.
  if (!(await claimPurchaseCheck(admin, purchase.id))) {
    return { ok: true, status: "pending" };
  }
  const { status } = await settleCreditPurchase(
    admin,
    {
      id: purchase.id,
      cartId: purchase.provider_transaction_id,
      createdAt: purchase.created_at,
    },
    maketou,
    CONFIRM_TIMEOUT_MS
  );
  if (status === "completed" || status === "failed") {
    revalidatePath("/", "layout");
  }
  return { ok: true, status };
}
