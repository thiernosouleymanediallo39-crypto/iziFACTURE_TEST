"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import { shareInvoicePdfAction } from "@/actions/invoice-pdf";
import {
  generateInvoicePdfFile,
  triggerBlobDownload,
  type GeneratedInvoicePdf,
} from "@/lib/pdf/download-invoice-pdf";
import {
  buildWhatsAppInvoiceUrl,
  buildWhatsAppMessage,
} from "@/lib/whatsapp";
import type { ClientPriorBalanceSummary } from "@/lib/client-balance";
import type { CompanySettings, InvoiceRecord } from "@/lib/mock-store";

interface WhatsAppShareDialogProps {
  open: boolean;
  invoice: InvoiceRecord;
  company: CompanySettings;
  priorBalance?: ClientPriorBalanceSummary;
  onClose: () => void;
  onNotify: (message: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

export function WhatsAppShareDialog(props: WhatsAppShareDialogProps) {
  if (!props.open) return null;
  return (
    <WhatsAppShareDialogInner
      key={`${props.invoice.id}-${props.invoice.total}-${props.invoice.amountPaid}-${props.priorBalance?.totalRemaining ?? 0}-${props.company.currency}`}
      invoice={props.invoice}
      company={props.company}
      priorBalance={props.priorBalance}
      onClose={props.onClose}
      onNotify={props.onNotify}
    />
  );
}

function WhatsAppShareDialogInner({
  invoice,
  company,
  priorBalance,
  onClose,
  onNotify,
}: Omit<WhatsAppShareDialogProps, "open">) {
  const [pdfData, setPdfData] = useState<GeneratedInvoicePdf | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | undefined>();
  const [generating, setGenerating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canNativeSharePdf, setCanNativeSharePdf] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    generateInvoicePdfFile(invoice, company, priorBalance)
      .then(async (result) => {
        if (cancelled) return;
        setPdfData(result);
        const supportsFileShare =
          typeof navigator !== "undefined" &&
          typeof navigator.share === "function" &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [result.file] });
        setCanNativeSharePdf(supportsFileShare);

        // Le lien doit être prêt avant le clic : sans lui, on retombe sur le
        // téléchargement du PDF à joindre à la main.
        const formData = new FormData();
        formData.set("invoiceId", invoice.id);
        formData.set("file", result.file);
        const shared = await shareInvoicePdfAction(formData).catch(() => null);
        if (!cancelled && shared?.ok) setPdfUrl(shared.url);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Impossible de préparer le PDF pour le moment.");
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEsc);

    return () => {
      cancelled = true;
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [invoice, company, priorBalance, onClose]);

  const messageText = buildWhatsAppMessage(invoice, company, {
    includePdfMention: true,
    pdfUrl,
    priorBalance,
  });

  // Partage natif mobile (Web Share API) : envoie directement le vrai fichier PDF à WhatsApp
  const handleNativeSharePdf = async () => {
    if (!pdfData) return;
    try {
      await navigator.share({
        title: `Facture ${invoice.number}`,
        text: messageText,
        files: [pdfData.file],
      });
      onNotify(`Facture PDF ${pdfData.fileName} partagée.`);
      onClose();
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      handleOpenWhatsApp();
    }
  };

  // Ouvre la discussion du client. Sans lien, télécharge le PDF à joindre à la main.
  const handleOpenWhatsApp = () => {
    if (pdfData && !pdfUrl) {
      triggerBlobDownload(pdfData.blob, pdfData.fileName);
    }
    const url = buildWhatsAppInvoiceUrl(invoice, company, {
      includePdfMention: true,
      pdfUrl,
      priorBalance,
    });
    window.open(url, "_blank", "noopener,noreferrer");
    onNotify(
      pdfUrl
        ? "WhatsApp ouvert : le message contient le lien du PDF."
        : pdfData
          ? `${pdfData.fileName} téléchargé — joignez-le dans WhatsApp.`
          : "Ouverture de WhatsApp..."
    );
    onClose();
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      onNotify("Message copié dans le presse-papiers.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify("Impossible de copier automatiquement.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-share-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[#E5E7EB] bg-white shadow-[0_20px_50px_rgba(17,24,39,0.22)] sm:max-w-[480px] sm:rounded-2xl sm:border"
      >
        {/* Poignée mobile */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-[#E5E7EB]" />
        </div>

        {/* En-tête */}
        <div className="flex items-start justify-between gap-3 border-b border-[#F1F2F5] px-5 pt-3 pb-4 sm:px-6 sm:pt-5">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#16A34A]/20 bg-[#EEF9F2] text-[#15803D]">
              <MessageCircle className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2
                id="wa-share-title"
                className="text-[16px] font-semibold text-[#111827]"
              >
                Envoyer la facture PDF par WhatsApp
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#717784]">
                Destinataire :{" "}
                <strong className="font-medium text-[#111827]">
                  {invoice.clientName}
                </strong>
                {invoice.clientPhone ? ` (${invoice.clientPhone})` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8F9FA] text-[#6B7280] hover:bg-[#EFEFF2] hover:text-[#111827] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corps */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
          {/* Statut du fichier PDF */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EAECEF] bg-[#FAFAFA] p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DC2626]/15 bg-[#FEF1F1] text-[#C81E1E]">
                {generating ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin text-[#6B7280]" />
                ) : (
                  <FileText className="h-4.5 w-4.5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[#111827]">
                  {pdfData?.fileName ?? `${invoice.number}.pdf`}
                </p>
                <p className="text-[12px] text-[#6B7280]">
                  {generating
                    ? "Préparation du PDF en cours..."
                    : error
                      ? error
                      : pdfData
                        ? `Document PDF A4 prêt · ${formatBytes(pdfData.blob.size)}`
                        : "Prêt"}
                </p>
              </div>
            </div>

            {pdfData && (
              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(pdfData.blob, pdfData.fileName)
                }
                title="Télécharger uniquement le PDF"
                aria-label="Télécharger uniquement le PDF"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] transition-all hover:bg-[#F3F4F6] active:scale-90 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Aperçu du message d'accompagnement */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#374151]">
                Message d&apos;accompagnement
              </span>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#525866] hover:text-[#111827] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#16A34A]" />
                    Copié
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copier
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-3 font-sans text-[12px] leading-relaxed text-[#374151]">
              {messageText}
            </pre>
          </div>

          {/* Explication claire selon l'appareil */}
          <p className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#4B5563]">
            {generating ? (
              "Préparation du lien de la facture…"
            ) : pdfUrl ? (
              <>
                Le message contient un{" "}
                <strong className="font-semibold text-[#111827]">
                  lien vers le PDF
                </strong>{" "}
                : votre client l&apos;ouvre d&apos;un simple clic, sans se
                connecter. Toute personne qui reçoit ce lien peut voir la
                facture.
              </>
            ) : (
              <>
                Le lien du PDF n&apos;a pas pu être créé : le bouton ci-dessous{" "}
                <strong className="font-semibold text-[#111827]">
                  télécharge le PDF
                </strong>{" "}
                et ouvre la conversation du client. Joignez ensuite le fichier
                (📎 → Document).
              </>
            )}
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 border-t border-[#F1F2F5] bg-[#FAFAFA] px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
          <button
            type="button"
            disabled={generating || !pdfData}
            onClick={handleOpenWhatsApp}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 text-[13.5px] font-semibold text-white shadow-[0_3px_10px_rgba(21,128,61,0.22)] transition-all hover:bg-[#166534] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            <MessageCircle className="h-4 w-4" />
            {generating || pdfUrl
              ? "Envoyer sur WhatsApp"
              : "Télécharger le PDF et ouvrir WhatsApp"}
          </button>

          {canNativeSharePdf && (
            <button
              type="button"
              disabled={generating || !pdfData}
              onClick={handleNativeSharePdf}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 text-[13px] font-medium text-[#111827] transition-all hover:bg-[#F9FAFB] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              Partager le fichier PDF
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
