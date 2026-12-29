import type { Metadata } from "next";
import { CreditsPageClient } from "@/components/credits/credits-client";
import { loadCreditPurchases } from "@/lib/data/credits";

export const metadata: Metadata = { title: "Crédits" };

export default async function CreditsPage({
  searchParams,
}: {
  searchParams: Promise<{ achat?: string | string[] }>;
}) {
  const [{ achat }, purchases] = await Promise.all([
    searchParams,
    loadCreditPurchases(),
  ]);

  return (
    <CreditsPageClient
      purchases={purchases}
      // Maketou ajoute son cartId à l'URL de retour : on ne garde que notre UUID.
      returningPurchaseId={
        typeof achat === "string" ? achat.slice(0, 36) : undefined
      }
    />
  );
}
