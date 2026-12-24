import type { InvoiceRecord } from "@/lib/mock-store";

export interface ClientPriorBalanceSummary {
  invoices: InvoiceRecord[];
  totalRemaining: number;
  hasPartialDeposit: boolean;
  label: string;
  cumulativeTotalDue: number;
}

function isUnpaidActiveInvoice(inv: InvoiceRecord): boolean {
  return (
    inv.status !== "draft" &&
    inv.status !== "cancelled" &&
    inv.remainingAmount > 0
  );
}

function isPartialDepositInvoice(inv: InvoiceRecord): boolean {
  return (
    inv.amountPaid > 0 ||
    inv.status === "partial_delivered" ||
    inv.status === "partial_not_delivered"
  );
}

/**
 * Retourne le solde impayé des factures ANTÉRIEURES d'un même client par rapport
 * à `currentInvoice` (ex. un reste d'acompte d'une commande précédente non soldée).
 * Ne modifie jamais le Total TTC légal de la facture courante.
 */
export function getClientPriorUnpaidSummary(
  allInvoices: InvoiceRecord[],
  currentInvoice: InvoiceRecord
): ClientPriorBalanceSummary {
  const currentIdx = allInvoices.findIndex((i) => i.id === currentInvoice.id);

  const priorInvoices = allInvoices.filter((other, idx) => {
    if (other.id === currentInvoice.id) return false;
    if (other.clientId !== currentInvoice.clientId) return false;
    if (!isUnpaidActiveInvoice(other)) return false;

    if (other.issueDate < currentInvoice.issueDate) return true;
    // Même date d'émission : la liste place les plus récentes en tête (index plus petit)
    if (
      other.issueDate === currentInvoice.issueDate &&
      currentIdx !== -1 &&
      idx > currentIdx
    ) {
      return true;
    }
    return false;
  });

  const totalRemaining = priorInvoices.reduce(
    (sum, inv) => sum + inv.remainingAmount,
    0
  );
  const hasPartialDeposit = priorInvoices.some(isPartialDepositInvoice);
  const label = hasPartialDeposit
    ? "Reste d'acompte antérieur"
    : "Solde antérieur impayé";

  const currentDue =
    currentInvoice.status === "cancelled" ? 0 : currentInvoice.remainingAmount;

  return {
    invoices: priorInvoices,
    totalRemaining,
    hasPartialDeposit,
    label,
    cumulativeTotalDue: currentDue + totalRemaining,
  };
}

/**
 * Retourne l'ensemble des soldes impayés en cours pour un client donné
 * (utile lors de la création d'une nouvelle facture avant son enregistrement).
 */
export function getClientOutstandingSummary(
  allInvoices: InvoiceRecord[],
  clientId: string,
  excludeInvoiceId?: string
): Omit<ClientPriorBalanceSummary, "cumulativeTotalDue"> {
  const unpaidInvoices = allInvoices.filter((inv) => {
    if (excludeInvoiceId && inv.id === excludeInvoiceId) return false;
    return inv.clientId === clientId && isUnpaidActiveInvoice(inv);
  });

  const totalRemaining = unpaidInvoices.reduce(
    (sum, inv) => sum + inv.remainingAmount,
    0
  );
  const hasPartialDeposit = unpaidInvoices.some(isPartialDepositInvoice);
  const label = hasPartialDeposit
    ? "Reste d'acompte antérieur"
    : "Solde antérieur impayé";

  return {
    invoices: unpaidInvoices,
    totalRemaining,
    hasPartialDeposit,
    label,
  };
}
