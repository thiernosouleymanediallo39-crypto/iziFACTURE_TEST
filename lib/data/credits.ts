import { getOffer, type CreditPurchaseRecord } from "@/lib/credits";
import { getActiveCompanyId } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";

/** Derniers achats de crédits de l'entreprise active. */
export async function loadCreditPurchases(): Promise<CreditPurchaseRecord[]> {
  const ctx = await getActiveCompanyId();
  if (!ctx) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("credit_purchases")
    .select("id, pack_id, credits, subscription_days, amount, currency, status, created_at")
    .eq("company_id", ctx.companyId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("[credits] lecture des achats:", error.message);
    return [];
  }

  return data.map((row) => ({
    id: row.id,
    packName: getOffer(row.pack_id)?.name ?? "Pack",
    credits: row.credits,
    subscriptionDays: row.subscription_days,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status as CreditPurchaseRecord["status"],
    createdAt: row.created_at.slice(0, 10),
  }));
}
