import type { InvoiceRecord } from "@/lib/mock-store";
import { STATUS_CONFIG } from "@/components/invoices/status-badge";
import { formatDateDMY } from "@/lib/dates";

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? "");
  // Neutralise les formules Excel (CSV injection)
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (safe.includes(";") || safe.includes('"') || safe.includes("\n")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildInvoicesCsv(
  invoices: InvoiceRecord[],
  currency: string
): string {
  const headers = [
    "Numéro",
    "Client",
    "Email",
    "Date d'émission",
    "Date d'échéance",
    "Statut",
    `Sous-total HT (${currency})`,
    `Remise (${currency})`,
    "TVA (%)",
    `Montant TVA (${currency})`,
    `Total TTC (${currency})`,
    `Encaissé (${currency})`,
    `Reste à payer (${currency})`,
  ];

  const rows = invoices.map((inv) => [
    inv.number,
    inv.clientName,
    inv.clientEmail,
    formatDateDMY(inv.issueDate),
    formatDateDMY(inv.dueDate),
    STATUS_CONFIG[inv.status]?.label ?? inv.status,
    inv.subtotal,
    inv.discountTotal ?? 0,
    inv.taxRate,
    inv.taxAmount,
    inv.total,
    inv.amountPaid,
    inv.remainingAmount,
  ]);

  const lines = [headers, ...rows].map((row) =>
    row.map(escapeCsvCell).join(";")
  );

  // BOM UTF-8 pour ouverture directe dans Microsoft Excel avec les accents français
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadInvoicesCsv(
  invoices: InvoiceRecord[],
  currency: string
): void {
  const csv = buildInvoicesCsv(invoices, currency);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const today = new Date().toISOString().slice(0, 10);

  const link = document.createElement("a");
  link.href = url;
  link.download = `izifacture-factures-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
