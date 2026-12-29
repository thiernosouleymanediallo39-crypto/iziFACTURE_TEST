import { STATUS_CONFIG } from "@/components/invoices/status-badge";
import type { ClientPriorBalanceSummary } from "@/lib/client-balance";
import { formatDateDMY } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { CompanySettings, InvoiceRecord } from "@/lib/mock-store";

/**
 * Nettoie un numéro de téléphone vers le format international sans "+" pour wa.me.
 * Si numéro local sénégalais à 9 chiffres (ex: 77 123 45 67), préfixe automatiquement 221.
 */
export function normalizePhoneForWhatsApp(phone?: string): string {
  if (!phone) return "";
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (
    digits.length === 9 &&
    (digits.startsWith("7") || digits.startsWith("3"))
  ) {
    return `221${digits}`;
  }
  return digits;
}

export function buildWhatsAppMessage(
  invoice: InvoiceRecord,
  company: CompanySettings,
  options?: {
    includePdfMention?: boolean;
    /** Lien public du PDF : WhatsApp ne permet pas de joindre un fichier par lien. */
    pdfUrl?: string;
    priorBalance?: ClientPriorBalanceSummary;
  }
): string {
  const statusLabel = STATUS_CONFIG[invoice.status].label;
  const prior = options?.priorBalance;
  const hasPrior = Boolean(prior && prior.totalRemaining > 0);

  const lines: string[] = [
    `Bonjour ${invoice.clientName},`,
    "",
    options?.includePdfMention && !options.pdfUrl
      ? `Veuillez trouver ci-joint votre facture *${invoice.number}* au format PDF, émise par *${company.name}* :`
      : `Voici le récapitulatif de votre facture *${invoice.number}* émise par *${company.name}* :`,
    `• Date d'émission : ${formatDateDMY(invoice.issueDate)}`,
    `• Échéance : ${formatDateDMY(invoice.dueDate)}`,
    `• Statut : ${statusLabel}`,
    `• Total TTC : *${formatMoney(invoice.total, company.currency)}*`,
  ];

  if (invoice.amountPaid > 0 && invoice.remainingAmount > 0) {
    lines.push(
      `• Déjà payé (acompte) : ${formatMoney(invoice.amountPaid, company.currency)}`
    );
    lines.push(
      `• *Reste à payer sur cette facture : ${formatMoney(invoice.remainingAmount, company.currency)}*`
    );
  }

  if (options?.pdfUrl) {
    lines.push("", "📄 *Votre facture en PDF :*", options.pdfUrl);
  }

  if (hasPrior && prior) {
    const refs = prior.invoices.map((i) => i.number).join(", ");
    lines.push(
      "",
      `⚠️ *Rappel — ${prior.label}* (${refs}) : *${formatMoney(prior.totalRemaining, company.currency)}*`,
      `• *Total cumulé à régler : ${formatMoney(prior.cumulativeTotalDue, company.currency)}*`
    );
  }

  const paymentChannels: string[] = [];
  if (company.waveNumber) paymentChannels.push(`Wave : ${company.waveNumber}`);
  if (company.orangeMoneyNumber)
    paymentChannels.push(`Orange Money : ${company.orangeMoneyNumber}`);
  if (company.freeMoneyNumber)
    paymentChannels.push(`Mobile Money : ${company.freeMoneyNumber}`);

  if (
    paymentChannels.length > 0 &&
    (invoice.remainingAmount > 0 || hasPrior)
  ) {
    lines.push("", "Moyens de paiement :");
    for (const ch of paymentChannels) {
      lines.push(`- ${ch}`);
    }
  }

  lines.push("", `Merci pour votre confiance — ${company.name}`);
  return lines.join("\n");
}

export function buildWhatsAppInvoiceUrl(
  invoice: InvoiceRecord,
  company: CompanySettings,
  options?: {
    includePdfMention?: boolean;
    /** Lien public du PDF : WhatsApp ne permet pas de joindre un fichier par lien. */
    pdfUrl?: string;
    priorBalance?: ClientPriorBalanceSummary;
  }
): string {
  const phone = normalizePhoneForWhatsApp(invoice.clientPhone);
  const text = encodeURIComponent(
    buildWhatsAppMessage(invoice, company, options)
  );

  return phone
    ? `https://wa.me/${phone}?text=${text}`
    : `https://wa.me/?text=${text}`;
}
