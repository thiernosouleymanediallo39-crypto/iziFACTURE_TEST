import type { ClientPriorBalanceSummary } from "@/lib/client-balance";
import type { CompanySettings, InvoiceRecord } from "@/lib/mock-store";

export interface GeneratedInvoicePdf {
  blob: Blob;
  file: File;
  fileName: string;
}

/**
 * Génère le fichier PDF vectoriel A4 en mémoire (Blob + File prêt au partage ou téléchargement).
 * Chargement paresseux de @react-pdf/renderer pour préserver la légèreté des pages.
 */
export async function generateInvoicePdfFile(
  invoice: InvoiceRecord,
  company: CompanySettings,
  priorBalance?: ClientPriorBalanceSummary
): Promise<GeneratedInvoicePdf> {
  const [{ pdf }, { InvoicePdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/lib/pdf/invoice-pdf-document"),
  ]);

  const blob = await pdf(
    <InvoicePdfDocument
      invoice={invoice}
      company={company}
      priorBalance={priorBalance}
    />
  ).toBlob();

  const fileName = `${invoice.number.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
  const file = new File([blob], fileName, { type: "application/pdf" });

  return { blob, file, fileName };
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Génère et télécharge directement la facture au format PDF vectoriel A4.
 */
export async function downloadInvoicePdf(
  invoice: InvoiceRecord,
  company: CompanySettings,
  priorBalance?: ClientPriorBalanceSummary
): Promise<void> {
  const { blob, fileName } = await generateInvoicePdfFile(
    invoice,
    company,
    priorBalance
  );
  triggerBlobDownload(blob, fileName);
}
