import Link from "next/link";
import { INVOICE_CREDIT_COST, formatSubscriptionEnd } from "@/lib/credits";
import { cn } from "@/lib/utils";

/** Rappel du coût en crédits, affiché tant que la facture n'est pas émise. */
export function InvoiceCreditNotice({
  credits,
  subscriptionUntil,
}: {
  credits: number;
  subscriptionUntil: string | null;
}) {
  const insufficient = !subscriptionUntil && credits < INVOICE_CREDIT_COST;
  const message = subscriptionUntil
    ? `Abonnement actif jusqu'au ${formatSubscriptionEnd(subscriptionUntil)} : factures illimitées.`
    : insufficient
      ? `Il faut ${INVOICE_CREDIT_COST} crédits pour émettre une facture et il vous en reste ${credits}. Vous pouvez l'enregistrer en brouillon.`
      : `Émettre cette facture utilise ${INVOICE_CREDIT_COST} crédits. Solde : ${credits}. Les brouillons sont gratuits.`;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-lg border px-3.5 py-2.5 text-[12.5px]",
        insufficient
          ? "border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]"
          : "border-[#E5E7EB] bg-white text-[#6B7280]"
      )}
    >
      <span>{message}</span>
      {insufficient && (
        <Link
          href="/credits"
          className="font-semibold text-[#9A3412] underline underline-offset-2"
        >
          Voir les offres
        </Link>
      )}
    </div>
  );
}
