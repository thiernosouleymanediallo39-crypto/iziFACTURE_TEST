import { settleCreditPurchase } from "@/lib/data/credit-purchases";
import {
  fetchMaketouSigningKey,
  getMaketouConfig,
  verifyMaketouSignature,
} from "@/lib/maketou";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Webhook de panier Maketou, dont l'URL est transmise à chaque achat.
 * Maketou ne réessaie que 2 fois : on répond 503 seulement si réessayer peut
 * aboutir, et la page Crédits permet toujours de revérifier un achat en attente.
 * Un rejeu est sans effet, car `complete_credit_purchase` ne crédite un achat
 * qu'une seule fois.
 */
export async function POST(request: Request): Promise<Response> {
  const config = getMaketouConfig();
  const admin = createAdminClient();
  if (!config || !admin) {
    console.error("[maketou] webhook reçu mais configuration incomplète.");
    return Response.json({ error: "Not configured" }, { status: 503 });
  }

  const signature = request.headers.get("x-cart-signature");
  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
  } | null;
  if (!signature || !body) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const publicKey = await fetchMaketouSigningKey();
  if (!publicKey) {
    return Response.json({ error: "Signing key unavailable" }, { status: 503 });
  }
  if (!verifyMaketouSignature(body, signature, publicKey)) {
    return Response.json({ error: "Invalid signature" }, { status: 403 });
  }
  if (typeof body.id !== "string") {
    return Response.json({ received: true, ignored: true });
  }

  const { data: purchase, error } = await admin
    .from("credit_purchases")
    .select("id, status, created_at")
    .eq("provider_transaction_id", body.id)
    .maybeSingle();
  if (error) {
    console.error("[maketou] lookup error:", error.message);
    return Response.json({ error: "Lookup failed" }, { status: 503 });
  }
  if (!purchase || purchase.status === "completed") {
    return Response.json({ received: true, ignored: true });
  }

  const { status } = await settleCreditPurchase(
    admin,
    { id: purchase.id, cartId: body.id, createdAt: purchase.created_at },
    config
  );
  if (status === "unavailable" || status === "pending") {
    return Response.json({ error: "Not settled yet" }, { status: 503 });
  }
  return Response.json({ received: true });
}
