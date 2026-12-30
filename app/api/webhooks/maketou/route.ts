import { z } from "zod";
import {
  claimPurchaseCheck,
  settleCreditPurchase,
} from "@/lib/data/credit-purchases";
import {
  fetchMaketouSigningKey,
  getMaketouConfig,
  verifyMaketouSignature,
} from "@/lib/maketou";
import { createAdminClient } from "@/lib/supabase/admin";

const NOT_SETTLED = () =>
  Response.json({ error: "Not settled yet" }, { status: 503 });

/**
 * Webhook de panier Maketou, dont l'URL est transmise à chaque achat.
 *
 * Son contenu n'est jamais cru : il indique seulement quel achat revérifier
 * auprès de l'API Maketou. Une signature invalide ne fait donc pas perdre un
 * paiement ; elle est journalisée et la vérification est limitée en fréquence.
 *
 * Maketou ne réessaie que 2 fois : on répond 503 seulement si réessayer peut
 * aboutir. Un rejeu est sans effet (`complete_credit_purchase` est idempotent).
 */
export async function POST(request: Request): Promise<Response> {
  const config = getMaketouConfig();
  const admin = createAdminClient();
  if (!config || !admin) {
    console.error("[maketou] webhook reçu mais configuration incomplète.");
    return Response.json({ error: "Not configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
  } | null;
  const cartId = z.uuid().safeParse(body?.id);
  if (!cartId.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { data: purchase, error } = await admin
    .from("credit_purchases")
    .select("id, status, created_at")
    .eq("provider_transaction_id", cartId.data)
    .maybeSingle();
  if (error) {
    console.error("[maketou] lookup error:", error.message);
    return Response.json({ error: "Lookup failed" }, { status: 503 });
  }
  if (!purchase || purchase.status === "completed") {
    return Response.json({ received: true, ignored: true });
  }

  const publicKey = await fetchMaketouSigningKey();
  const signed =
    publicKey !== null &&
    verifyMaketouSignature(
      body,
      request.headers.get("x-cart-signature"),
      publicKey
    );
  if (!signed) {
    console.warn(`[maketou] signature non vérifiée, achat ${purchase.id}`);
    if (!(await claimPurchaseCheck(admin, purchase.id))) return NOT_SETTLED();
  }

  const { status } = await settleCreditPurchase(
    admin,
    { id: purchase.id, cartId: cartId.data, createdAt: purchase.created_at },
    config
  );
  console.info(`[maketou] webhook, achat ${purchase.id} : ${status}`);
  if (status === "unavailable" || status === "pending") return NOT_SETTLED();
  return Response.json({ received: true });
}
