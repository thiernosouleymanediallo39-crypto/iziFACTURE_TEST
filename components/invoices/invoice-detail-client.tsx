"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Check,
  ChevronDown,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandLogo } from "@/components/ui/logo";
import {
  STATUS_CONFIG,
  STATUS_OPTIONS,
  StatusBadge,
} from "@/components/invoices/status-badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MoneyInput } from "@/components/ui/money-input";
import { WhatsAppShareDialog } from "@/components/invoices/whatsapp-share-dialog";
import { useMockStore } from "@/lib/mock-store";
import { montantEnLettres } from "@/lib/amount-in-words";
import { getClientPriorUnpaidSummary } from "@/lib/client-balance";
import { computeLineTotal } from "@/lib/invoice-math";
import { getCurrencySymbol } from "@/lib/currencies";
import { formatDateDMY } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { INVOICE_CREDIT_COST } from "@/lib/credits";
import { downloadInvoicePdf } from "@/lib/pdf/download-invoice-pdf";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/lib/mock-dashboard-data";
import { cn } from "@/lib/utils";

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface InvoiceDetailClientProps {
  invoiceId: string;
}

export function InvoiceDetailClient({ invoiceId }: InvoiceDetailClientProps) {
  const router = useRouter();
  const {
    hydrated,
    invoices,
    company,
    subscriptionUntil,
    notify,
    getInvoiceById,
    updateInvoiceStatus,
    duplicateInvoice,
    cancelInvoice,
    recordPayment,
    deletePayment,
    deleteInvoice,
  } = useMockStore();
  const invoice = getInvoiceById(invoiceId);
  const currency = company.currency;
  const currencySymbol = getCurrencySymbol(currency);

  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [sheetTapCount, setSheetTapCount] = useState(0);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Formulaire d'enregistrement d'acompte / paiement
  const [payAmount, setPayAmount] = useState<string>("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("Wave");
  const [payDate, setPayDate] = useState<string>(getTodayISO());
  const [payDelivered, setPayDelivered] = useState<boolean>(true);
  const [payNote, setPayNote] = useState<string>("");
  const [payError, setPayError] = useState<string | null>(null);

  // États tactiles harmonisés pour tous les boutons d'action (desktop & mobile)
  const [pdfBtnTap, setPdfBtnTap] = useState(0);
  const [pdfBtnPressed, setPdfBtnPressed] = useState(false);
  const [waBtnTap, setWaBtnTap] = useState(0);
  const [waBtnPressed, setWaBtnPressed] = useState(false);
  const [payBtnTap, setPayBtnTap] = useState(0);
  const [payBtnPressed, setPayBtnPressed] = useState(false);
  const [statusBtnTap, setStatusBtnTap] = useState(0);
  const [statusBtnPressed, setStatusBtnPressed] = useState(false);
  const [editBtnTap, setEditBtnTap] = useState(0);
  const [editBtnPressed, setEditBtnPressed] = useState(false);
  const [dupBtnTap, setDupBtnTap] = useState(0);
  const [dupBtnPressed, setDupBtnPressed] = useState(false);
  const [cancelBtnTap, setCancelBtnTap] = useState(0);
  const [cancelBtnPressed, setCancelBtnPressed] = useState(false);
  const [deleteBtnTap, setDeleteBtnTap] = useState(0);
  const [deleteBtnPressed, setDeleteBtnPressed] = useState(false);

  const statusMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!statusMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(e.target as Node)
      ) {
        setStatusMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStatusMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [statusMenuOpen]);

  useEffect(() => {
    if (!paymentModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPaymentModalOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [paymentModalOpen]);

  if (!hydrated) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-52 rounded-lg" />
        <Card className="border-[#E5E7EB] bg-white p-6 shadow-none">
          <div className="space-y-4">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        </Card>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="animate-soft-fade space-y-6">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux factures
        </Link>

        <Card className="border-[#E5E7EB] bg-white px-6 py-16 text-center shadow-none">
          <h1 className="text-[16px] font-semibold text-[#111827]">
            Facture introuvable
          </h1>
          <p className="mt-1.5 text-[13px] text-[#717784]">
            Cette facture a peut-être été supprimée ou n&apos;existe pas.
          </p>
          <Link
            href="/invoices"
            className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white hover:bg-[#27272A]"
          >
            Voir toutes les factures
          </Link>
        </Card>
      </div>
    );
  }

  const priorBalance = getClientPriorUnpaidSummary(invoices, invoice);

  const isUnpaidOwed =
    invoice.status !== "draft" &&
    invoice.status !== "cancelled" &&
    invoice.status !== "paid_delivered" &&
    invoice.status !== "paid_not_delivered" &&
    (invoice.remainingAmount > 0 ||
      invoice.status === "sent" ||
      invoice.status === "delivered_not_paid" ||
      invoice.status === "partial_delivered" ||
      invoice.status === "partial_not_delivered" ||
      invoice.status === "overdue");

  const clientStatusBadgeClass = isUnpaidOwed
    ? "border-[#991B1B] text-[#991B1B]"
    : invoice.status === "paid_delivered"
      ? "border-[#15803D] text-[#15803D]"
      : invoice.status === "paid_not_delivered"
        ? "border-[#1D4ED8] text-[#1D4ED8]"
        : "border-[#4B5563] text-[#374151]";

  const paidPercent =
    invoice.total > 0
      ? Math.min(100, Math.round((invoice.amountPaid / invoice.total) * 100))
      : 0;

  const openPaymentModal = () => {
    setPayBtnTap((c) => c + 1);
    setPayAmount(String(invoice.remainingAmount));
    setPayDate(getTodayISO());
    setPayDelivered(
      STATUS_CONFIG[invoice.status].isDelivered || invoice.amountPaid > 0
    );
    setPayNote("");
    setPayError(null);
    window.setTimeout(() => {
      setPaymentModalOpen(true);
    }, 95);
  };

  const handlePaymentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPayError(null);

    const parsedAmount = Math.round(Number(payAmount));
    const res = await recordPayment(invoice.id, {
      amount: parsedAmount,
      method: payMethod,
      paidOn: payDate || getTodayISO(),
      note: payNote,
      delivered: payDelivered,
    });

    if (!res.ok) {
      setPayError(res.error ?? "Impossible d'enregistrer ce paiement.");
      return;
    }

    setPaymentModalOpen(false);
    setSheetTapCount((c) => c + 1);
  };

  // Un brouillon est gratuit : le partager reviendrait à contourner les crédits.
  const blockedAsDraft = () => {
    if (invoice.status !== "draft") return false;
    notify(
      `Ce document est un brouillon. Changez son statut pour l'émettre${subscriptionUntil ? "" : ` (${INVOICE_CREDIT_COST} crédits)`} avant de le partager.`,
      "info"
    );
    return true;
  };

  const handleDownloadPdf = async () => {
    setPdfBtnTap((c) => c + 1);
    if (blockedAsDraft()) return;
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await downloadInvoicePdf(invoice, company, priorBalance);
      notify(`PDF ${invoice.number}.pdf téléchargé.`);
    } catch {
      notify("Erreur lors de la génération du PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleShareWhatsApp = () => {
    setWaBtnTap((c) => c + 1);
    if (blockedAsDraft()) return;
    window.setTimeout(() => {
      setWhatsAppModalOpen(true);
    }, 95);
  };

  const handleDuplicate = async () => {
    setDupBtnTap((c) => c + 1);
    const res = await duplicateInvoice(invoice.id);
    if (res.ok) {
      window.setTimeout(() => {
        router.push(`/invoices/${res.invoice.id}/edit`);
      }, 110);
    }
  };

  const handleCancelClick = () => {
    setCancelBtnTap((c) => c + 1);
    window.setTimeout(() => {
      setCancelConfirmOpen(true);
    }, 110);
  };

  const handleCancelConfirm = async () => {
    await cancelInvoice(invoice.id);
    setCancelConfirmOpen(false);
    setSheetTapCount((c) => c + 1);
  };

  const handleDeleteClick = () => {
    setDeleteBtnTap((c) => c + 1);
    window.setTimeout(() => {
      setConfirmOpen(true);
    }, 110);
  };

  const handleDeleteConfirm = async () => {
    const res = await deleteInvoice(invoice.id);
    setConfirmOpen(false);
    if (res.ok) {
      router.push("/invoices");
    }
  };

  return (
    <div className="animate-soft-fade space-y-6">
      {/* Barre supérieure : retour + actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Factures
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] tabular-nums">
              {invoice.number}
            </h1>
            <StatusBadge status={invoice.status} />
          </div>
        </div>

        {/* Boutons d'action avec exactement la même sensation tactile */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Exporter PDF */}
          <button
            type="button"
            disabled={downloadingPdf}
            onPointerDown={() => setPdfBtnPressed(true)}
            onPointerUp={() => setPdfBtnPressed(false)}
            onPointerCancel={() => setPdfBtnPressed(false)}
            onPointerLeave={() => setPdfBtnPressed(false)}
            onClick={handleDownloadPdf}
            className={cn(
              "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111827] transition-all duration-150 hover:border-[#D1D5DB] hover:bg-[#F9FAFB] disabled:opacity-60 cursor-pointer",
              pdfBtnPressed && "scale-[0.95] border-[#111827]/35 bg-[#F3F4F6]"
            )}
          >
            {pdfBtnTap > 0 && (
              <span
                key={pdfBtnTap}
                aria-hidden="true"
                style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
              />
            )}
            <span
              key={pdfBtnTap > 0 ? `pdf-${pdfBtnTap}` : "pdf-idle"}
              className={cn("inline-flex", pdfBtnTap > 0 && "animate-icon-tap")}
            >
              {downloadingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6B7280]" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#4B5563]" />
              )}
            </span>
            PDF
          </button>

          {/* Partager via WhatsApp */}
          <button
            type="button"
            onPointerDown={() => setWaBtnPressed(true)}
            onPointerUp={() => setWaBtnPressed(false)}
            onPointerCancel={() => setWaBtnPressed(false)}
            onPointerLeave={() => setWaBtnPressed(false)}
            onClick={handleShareWhatsApp}
            className={cn(
              "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#16A34A]/25 bg-[#EEF9F2] px-3 text-[13px] font-medium text-[#15803D] transition-all duration-150 hover:border-[#16A34A]/45 hover:bg-[#E2F6EA] cursor-pointer",
              waBtnPressed && "scale-[0.95] border-[#16A34A]/60 bg-[#D1F2DE]"
            )}
          >
            {waBtnTap > 0 && (
              <span
                key={waBtnTap}
                aria-hidden="true"
                style={{ "--contour-rgb": "22, 163, 74" } as CSSProperties}
                className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
              />
            )}
            <span
              key={waBtnTap > 0 ? `wa-${waBtnTap}` : "wa-idle"}
              className={cn("inline-flex", waBtnTap > 0 && "animate-icon-tap")}
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </span>
            WhatsApp
          </button>

          {/* Enregistrer un acompte / paiement (visible tant qu'il reste un solde et facture non annulée) */}
          {invoice.remainingAmount > 0 && invoice.status !== "cancelled" && (
            <button
              type="button"
              onPointerDown={() => setPayBtnPressed(true)}
              onPointerUp={() => setPayBtnPressed(false)}
              onPointerCancel={() => setPayBtnPressed(false)}
              onPointerLeave={() => setPayBtnPressed(false)}
              onClick={openPaymentModal}
              className={cn(
                "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#7C3AED]/30 bg-[#F3EFFE] px-3.5 text-[13px] font-medium text-[#5B21B6] transition-all duration-150 hover:border-[#7C3AED]/45 hover:bg-[#EAE3FD] cursor-pointer",
                payBtnPressed && "scale-[0.95] border-[#7C3AED]/60 bg-[#E1D7FC]"
              )}
            >
              {payBtnTap > 0 && (
                <span
                  key={payBtnTap}
                  aria-hidden="true"
                  style={{ "--contour-rgb": "124, 58, 237" } as CSSProperties}
                  className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
                />
              )}
              <span
                key={payBtnTap > 0 ? `pay-${payBtnTap}` : "pay-idle"}
                className={cn("inline-flex", payBtnTap > 0 && "animate-icon-tap")}
              >
                <Wallet className="h-3.5 w-3.5" />
              </span>
              Acompte / Paiement
            </button>
          )}

          {/* Changer le statut */}
          <div ref={statusMenuRef} className="relative">
            <button
              type="button"
              onPointerDown={() => setStatusBtnPressed(true)}
              onPointerUp={() => setStatusBtnPressed(false)}
              onPointerCancel={() => setStatusBtnPressed(false)}
              onPointerLeave={() => setStatusBtnPressed(false)}
              onClick={() => {
                setStatusBtnTap((c) => c + 1);
                setStatusMenuOpen((open) => !open);
              }}
              aria-expanded={statusMenuOpen}
              aria-haspopup="menu"
              className={cn(
                "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-[13px] font-medium text-[#111827] transition-all duration-150 hover:border-[#D1D5DB] hover:bg-[#F9FAFB] cursor-pointer",
                statusBtnPressed &&
                  "scale-[0.95] border-[#111827]/35 bg-[#F3F4F6]"
              )}
            >
              {statusBtnTap > 0 && (
                <span
                  key={statusBtnTap}
                  aria-hidden="true"
                  style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                  className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
                />
              )}
              Changer le statut
              <span
                key={statusBtnTap > 0 ? `chev-${statusBtnTap}` : "chev-idle"}
                className={cn(
                  "inline-flex",
                  statusBtnTap > 0 && "animate-icon-tap"
                )}
              >
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-[#6B7280] transition-transform duration-150",
                    statusMenuOpen && "rotate-180"
                  )}
                />
              </span>
            </button>

            {statusMenuOpen && (
              <div
                role="menu"
                className="animate-soft-fade absolute left-0 top-[calc(100%+6px)] z-30 w-56 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_12px_30px_rgba(17,24,39,0.12)] sm:left-auto sm:right-0"
              >
                {STATUS_OPTIONS.map((opt) => {
                  const selected = invoice.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void updateInvoiceStatus(invoice.id, opt.value);
                        setStatusMenuOpen(false);
                        setSheetTapCount((c) => c + 1);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-all duration-150 active:scale-[0.97] cursor-pointer",
                        selected
                          ? "bg-[#F3F4F6] font-medium text-[#111827]"
                          : "text-[#374151] hover:bg-[#F9FAFB]"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={cn("h-2 w-2 rounded-full", opt.dotClass)}
                        />
                        {opt.label}
                      </span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 text-[#111827]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dupliquer */}
          <button
            type="button"
            onPointerDown={() => setDupBtnPressed(true)}
            onPointerUp={() => setDupBtnPressed(false)}
            onPointerCancel={() => setDupBtnPressed(false)}
            onPointerLeave={() => setDupBtnPressed(false)}
            onClick={handleDuplicate}
            className={cn(
              "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111827] transition-all duration-150 hover:border-[#D1D5DB] hover:bg-[#F9FAFB] cursor-pointer",
              dupBtnPressed && "scale-[0.95] border-[#111827]/35 bg-[#F3F4F6]"
            )}
          >
            {dupBtnTap > 0 && (
              <span
                key={dupBtnTap}
                aria-hidden="true"
                style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
              />
            )}
            <span
              key={dupBtnTap > 0 ? `dup-${dupBtnTap}` : "dup-idle"}
              className={cn("inline-flex", dupBtnTap > 0 && "animate-icon-tap")}
            >
              <Copy className="h-3.5 w-3.5 text-[#4B5563]" />
            </span>
            Dupliquer
          </button>

          {/* Annuler la facture (uniquement si aucun paiement enregistré) */}
          {invoice.status !== "cancelled" && invoice.amountPaid === 0 && (
            <button
              type="button"
              onPointerDown={() => setCancelBtnPressed(true)}
              onPointerUp={() => setCancelBtnPressed(false)}
              onPointerCancel={() => setCancelBtnPressed(false)}
              onPointerLeave={() => setCancelBtnPressed(false)}
              onClick={handleCancelClick}
              className={cn(
                "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#525866] transition-all duration-150 hover:border-[#D1D5DB] hover:bg-[#F9FAFB] hover:text-[#111827] cursor-pointer",
                cancelBtnPressed &&
                  "scale-[0.95] border-[#6B7280]/45 bg-[#F3F4F6]"
              )}
            >
              {cancelBtnTap > 0 && (
                <span
                  key={cancelBtnTap}
                  aria-hidden="true"
                  style={{ "--contour-rgb": "107, 114, 128" } as CSSProperties}
                  className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
                />
              )}
              <span
                key={cancelBtnTap > 0 ? `can-${cancelBtnTap}` : "can-idle"}
                className={cn(
                  "inline-flex",
                  cancelBtnTap > 0 && "animate-icon-tap"
                )}
              >
                <Ban className="h-3.5 w-3.5" />
              </span>
              Annuler
            </button>
          )}

          {/* Modifier */}
          <Link
            href={`/invoices/${invoice.id}/edit`}
            onPointerDown={() => setEditBtnPressed(true)}
            onPointerUp={() => setEditBtnPressed(false)}
            onPointerCancel={() => setEditBtnPressed(false)}
            onPointerLeave={() => setEditBtnPressed(false)}
            onClick={() => setEditBtnTap((c) => c + 1)}
            className={cn(
              "relative inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-[13px] font-medium text-white transition-all duration-150 hover:bg-[#27272A]",
              editBtnPressed && "scale-[0.95] bg-[#1F2937]"
            )}
          >
            {editBtnTap > 0 && (
              <span
                key={editBtnTap}
                aria-hidden="true"
                style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
              />
            )}
            <span
              key={editBtnTap > 0 ? `edit-${editBtnTap}` : "edit-idle"}
              className={cn(
                "inline-flex",
                editBtnTap > 0 && "animate-icon-tap"
              )}
            >
              <Pencil className="h-3.5 w-3.5" />
            </span>
            Modifier
          </Link>

          {/* Supprimer */}
          <button
            type="button"
            onPointerDown={() => setDeleteBtnPressed(true)}
            onPointerUp={() => setDeleteBtnPressed(false)}
            onPointerCancel={() => setDeleteBtnPressed(false)}
            onPointerLeave={() => setDeleteBtnPressed(false)}
            onClick={handleDeleteClick}
            className={cn(
              "relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3.5 text-[13px] font-medium text-[#C81E1E] transition-all duration-150 hover:border-[#FCA5A5] hover:bg-[#FEF2F2] cursor-pointer",
              deleteBtnPressed && "scale-[0.95] border-[#DC2626]/60 bg-[#FEE2E2]"
            )}
          >
            {deleteBtnTap > 0 && (
              <span
                key={deleteBtnTap}
                aria-hidden="true"
                style={{ "--contour-rgb": "220, 38, 38" } as CSSProperties}
                className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
              />
            )}
            <span
              key={deleteBtnTap > 0 ? `del-${deleteBtnTap}` : "del-idle"}
              className={cn(
                "inline-flex",
                deleteBtnTap > 0 && "animate-icon-tap"
              )}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </span>
            Supprimer
          </button>
        </div>
      </div>

      {/* Feuille de facture complète */}
      <Card
        onClick={() => setSheetTapCount((c) => c + 1)}
        className="relative overflow-hidden border-[#E5E7EB] bg-white shadow-none"
      >
        {sheetTapCount > 0 && (
          <span
            key={sheetTapCount}
            aria-hidden="true"
            style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
            className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
          />
        )}

        <div className="p-5 sm:p-8">
          {/* En-tête document */}
          <div className="flex flex-col justify-between gap-6 border-b border-[#EFEFF2] pb-6 sm:flex-row sm:items-start">
            <div>
              {company.logoDataUrl ? (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={company.logoDataUrl}
                    alt={company.name}
                    className="h-11 w-11 rounded-lg border border-[#EAECEF] object-contain p-1"
                  />
                  <span className="text-[16px] font-bold tracking-[-0.02em] text-[#111827]">
                    {company.name}
                  </span>
                </div>
              ) : (
                <BrandLogo />
              )}
              <div className="mt-3 space-y-0.5 text-[12.5px] text-[#6B7280]">
                <p className="font-medium text-[#111827]">
                  {company.name}
                  {company.legalForm ? ` · ${company.legalForm}` : ""}
                </p>
                <p>
                  {[company.address, company.city, company.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {(company.taxId || company.rccm) && (
                  <p className="tabular-nums">
                    {[
                      company.taxId
                        ? `${company.taxIdLabel || "NINEA"} : ${company.taxId}`
                        : "",
                      company.rccm ? `RCCM : ${company.rccm}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <p>
                  {[company.phone, company.email].filter(Boolean).join(" · ")}
                </p>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9CA3AF]">
                Facture
              </p>
              <p className="mt-1 text-[18px] font-bold text-[#111827] tabular-nums">
                {invoice.number}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[#6B7280] sm:justify-end">
                <span className="tabular-nums">
                  Émission :{" "}
                  <strong className="font-medium text-[#111827]">
                    {formatDateDMY(invoice.issueDate)}
                  </strong>
                </span>
                <span className="tabular-nums">
                  Échéance :{" "}
                  <strong
                    className={cn(
                      "font-medium",
                      invoice.status === "overdue"
                        ? "text-[#B91C1C]"
                        : "text-[#111827]"
                    )}
                  >
                    {formatDateDMY(invoice.dueDate)}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Coordonnées client + statut bien visible au niveau du nom */}
          <div className="mt-6 rounded-xl border border-[#F0F1F4] bg-[#FAFAFA] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Facturé à
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <p className="text-[14.5px] font-semibold text-[#111827]">
                {invoice.clientName}
              </p>
              <span
                className={cn(
                  "inline-flex items-center rounded-md border-[1.5px] bg-white px-2.5 py-0.5 text-[12px] font-bold leading-tight",
                  clientStatusBadgeClass
                )}
              >
                ({STATUS_CONFIG[invoice.status].label})
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[#6B7280]">
              {invoice.clientEmail && <span>{invoice.clientEmail}</span>}
              {invoice.clientPhone && <span>{invoice.clientPhone}</span>}
              {invoice.clientAddress && <span>{invoice.clientAddress}</span>}
            </div>
          </div>

          {/* Alerte / Rappel de solde antérieur impayé du client (ex. reste d'acompte d'une commande précédente) */}
          {priorBalance.totalRemaining > 0 && (
            <div className="mt-4 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#6D28D9]">
                    <AlertCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-[#4C1D95]">
                      {priorBalance.label} non soldé :{" "}
                      <span className="tabular-nums">
                        {formatMoney(priorBalance.totalRemaining, currency)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#6D28D9]">
                      Ce client doit encore un solde sur{" "}
                      {priorBalance.invoices.length > 1
                        ? `${priorBalance.invoices.length} factures précédentes`
                        : "une facture précédente"}
                      .
                    </p>
                  </div>
                </div>
                <div className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-right ring-1 ring-inset ring-[#DDD6FE]">
                  <p className="text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#6D28D9]">
                    Total cumulé dû
                  </p>
                  <p className="text-[14px] font-bold text-[#4C1D95] tabular-nums">
                    {formatMoney(priorBalance.cumulativeTotalDue, currency)}
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 border-t border-[#DDD6FE]/80 pt-3">
                {priorBalance.invoices.map((oldInv) => (
                  <Link
                    key={oldInv.id}
                    href={`/invoices/${oldInv.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 text-[12.5px] transition-colors hover:bg-white"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#111827] tabular-nums">
                        {oldInv.number}
                      </span>
                      <span className="text-[#6B7280] tabular-nums">
                        du {formatDateDMY(oldInv.issueDate)}
                      </span>
                      <StatusBadge
                        status={oldInv.status}
                        className="px-2 py-0.5 text-[10.5px]"
                      />
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#5B21B6] tabular-nums">
                      {oldInv.amountPaid > 0 && (
                        <span className="font-normal text-[#6B7280]">
                          Payé {formatMoney(oldInv.amountPaid, currency)} /{" "}
                          {formatMoney(oldInv.total, currency)} ·
                        </span>
                      )}
                      Reste {formatMoney(oldInv.remainingAmount, currency)}
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7C3AED]" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Tableau des lignes (Desktop) : Quantité | Produit | Prix unitaire | Prix total */}
          <div className="mt-6 hidden overflow-hidden rounded-xl border border-[#CBD5E1] sm:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b-[1.5px] border-[#9CA3AF] bg-[#F3F4F6] text-[12px] font-semibold uppercase tracking-[0.03em] text-[#374151]">
                  <th className="w-[14%] border-r border-[#CBD5E1] px-3 py-3 text-center font-semibold">
                    Quantité
                  </th>
                  <th className="w-[46%] border-r border-[#CBD5E1] px-4 py-3 font-semibold">
                    Produit
                  </th>
                  <th className="w-[20%] border-r border-[#CBD5E1] px-4 py-3 text-right font-semibold">
                    Prix unitaire
                  </th>
                  <th className="w-[20%] px-4 py-3 text-right font-semibold">
                    Prix total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1] text-[13.5px]">
                {invoice.items.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={idx % 2 === 1 ? "bg-[#FAFAFB]" : "bg-white"}
                  >
                    <td className="border-r border-[#CBD5E1] px-3 py-3.5 text-center font-medium text-[#374151] tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="border-r border-[#CBD5E1] px-4 py-3.5 font-medium text-[#111827]">
                      {item.description}
                    </td>
                    <td className="border-r border-[#CBD5E1] px-4 py-3.5 text-right text-[#4B5563] tabular-nums whitespace-nowrap">
                      {formatMoney(item.unitPrice, currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                      {formatMoney(
                        computeLineTotal(item.quantity, item.unitPrice),
                        currency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Lignes empilées sur Mobile avec séparateurs nets */}
          <div className="mt-6 sm:hidden">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
              Produits ({invoice.items.length})
            </p>
            <div className="divide-y divide-[#CBD5E1] overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
              {invoice.items.map((item, idx) => (
                <div
                  key={item.id}
                  className={cn(
                    "p-3.5",
                    idx % 2 === 1 ? "bg-[#FAFAFB]" : "bg-white"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13.5px] font-medium text-[#111827]">
                      <span className="mr-1.5 inline-flex rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[11.5px] font-semibold text-[#374151] tabular-nums">
                        {item.quantity}×
                      </span>
                      {item.description}
                    </p>
                    <span className="shrink-0 text-[13.5px] font-semibold text-[#111827] tabular-nums">
                      {formatMoney(
                        computeLineTotal(item.quantity, item.unitPrice),
                        currency
                      )}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] text-[#6B7280] tabular-nums">
                    Prix unitaire : {formatMoney(item.unitPrice, currency)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Bloc totaux + suivi acompte / reste à payer */}
          <div className="mt-6 flex justify-end border-t border-[#EFEFF2] pt-6">
            <div className="w-full space-y-2 text-[13.5px] sm:max-w-[330px]">
              <div className="flex items-center justify-between text-[#6B7280]">
                <span>Sous-total HT</span>
                <span className="font-medium text-[#111827] tabular-nums">
                  {formatMoney(invoice.subtotal, currency)}
                </span>
              </div>
              {(invoice.discountTotal ?? 0) > 0 && (
                <div className="flex items-center justify-between text-[#15803D]">
                  <span>
                    Remise{" "}
                    {invoice.discountType === "percent" && invoice.discountValue
                      ? `(${invoice.discountValue} %)`
                      : "(fixe)"}
                  </span>
                  <span className="font-medium tabular-nums">
                    - {formatMoney(invoice.discountTotal ?? 0, currency)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#6B7280]">
                <span>TVA ({invoice.taxRate} %)</span>
                <span className="font-medium text-[#111827] tabular-nums">
                  {formatMoney(invoice.taxAmount, currency)}
                </span>
              </div>
              <div
                className={cn(
                  "flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-[15.5px] font-bold",
                  isUnpaidOwed ? "text-[#991B1B]" : "text-[#111827]"
                )}
              >
                <span>Total TTC</span>
                <span className="tabular-nums">
                  {formatMoney(invoice.total, currency)}
                </span>
              </div>

              {/* Détail acomptes versés & reste à payer */}
              <div className="mt-3 space-y-2 rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-3.5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#6B7280]">Déjà payé (acomptes)</span>
                  <span className="font-semibold text-[#15803D] tabular-nums">
                    {formatMoney(invoice.amountPaid, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[13.5px]">
                  <span className="font-medium text-[#111827]">
                    Reste à payer
                  </span>
                  <span
                    className={cn(
                      "font-bold tabular-nums",
                      invoice.remainingAmount > 0
                        ? "text-[#991B1B]"
                        : "text-[#15803D]"
                    )}
                  >
                    {formatMoney(invoice.remainingAmount, currency)}
                  </span>
                </div>

                {/* Barre de progression d'encaissement */}
                <div className="pt-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        paidPercent === 100 ? "bg-[#16A34A]" : "bg-[#7C3AED]"
                      )}
                      style={{ width: `${paidPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-right text-[11px] font-medium text-[#6B7280] tabular-nums">
                    {paidPercent} % encaissé
                  </p>
                </div>

                {priorBalance.totalRemaining > 0 && (
                  <div className="mt-2.5 space-y-1.5 border-t border-[#E5E7EB] pt-2.5">
                    <div className="flex items-center justify-between text-[12.5px] text-[#6D28D9]">
                      <span>
                        {priorBalance.label} ({priorBalance.invoices.length})
                      </span>
                      <span className="font-semibold tabular-nums">
                        + {formatMoney(priorBalance.totalRemaining, currency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[13.5px] font-bold text-[#4C1D95]">
                      <span>Total cumulé dû</span>
                      <span className="tabular-nums">
                        {formatMoney(priorBalance.cumulativeTotalDue, currency)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Montant en lettres (mention légale zone FCFA) */}
          <div className="mt-6 rounded-xl border-l-2 border-[#111111] bg-[#FAFAFA] px-4 py-3 text-[12.5px] text-[#4B5563]">
            Arrêtée la présente facture à la somme de :{" "}
            <strong className="font-semibold text-[#111827]">
              {montantEnLettres(invoice.total, currency)}
            </strong>
            .
          </div>

          {/* Coordonnées de paiement configurées dans Paramètres */}
          {(company.waveNumber ||
            company.orangeMoneyNumber ||
            company.freeMoneyNumber ||
            company.bankDetails) && (
            <div className="mt-4 rounded-xl border border-[#F0F1F4] bg-white px-4 py-3 text-[12.5px] text-[#4B5563]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Moyens de paiement
              </p>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
                {company.waveNumber && (
                  <span>
                    <strong className="font-medium text-[#111827]">Wave :</strong>{" "}
                    <span className="tabular-nums">{company.waveNumber}</span>
                  </span>
                )}
                {company.orangeMoneyNumber && (
                  <span>
                    <strong className="font-medium text-[#111827]">
                      Orange Money :
                    </strong>{" "}
                    <span className="tabular-nums">
                      {company.orangeMoneyNumber}
                    </span>
                  </span>
                )}
                {company.freeMoneyNumber && (
                  <span>
                    <strong className="font-medium text-[#111827]">
                      Mobile Money :
                    </strong>{" "}
                    <span className="tabular-nums">
                      {company.freeMoneyNumber}
                    </span>
                  </span>
                )}
                {company.bankDetails && (
                  <span>
                    <strong className="font-medium text-[#111827]">
                      Virement :
                    </strong>{" "}
                    {company.bankDetails}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {invoice.notes && (
            <div className="mt-4 rounded-xl border border-[#F0F1F4] bg-[#FAFAFA] px-4 py-3 text-[12.5px] text-[#6B7280]">
              <span className="font-medium text-[#111827]">Note : </span>
              {invoice.notes}
            </div>
          )}
        </div>
      </Card>

      {/* Historique des paiements & acomptes */}
      <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#111827]">
              Historique des paiements &amp; acomptes
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#717784]">
              Enregistrez chaque versement (acompte à la livraison, solde final)
              pour suivre le reste à payer.
            </p>
          </div>

          {invoice.remainingAmount > 0 && (
            <button
              type="button"
              onClick={openPaymentModal}
              className="inline-flex h-8.5 w-fit items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-[12.5px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.96] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter un versement
            </button>
          )}
        </div>

        {invoice.payments.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#E5E7EB] bg-[#FAFAFA] px-4 py-6 text-center">
            <p className="text-[13px] font-medium text-[#374151]">
              Aucun paiement enregistré pour le moment
            </p>
            <p className="mt-1 text-[12px] text-[#717784]">
              Reste à payer :{" "}
              <strong className="text-[#111827] tabular-nums">
                {formatMoney(invoice.remainingAmount, currency)}
              </strong>
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#F1F2F5] rounded-xl border border-[#EFEFF2]">
            {invoice.payments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-[#111827] tabular-nums">
                      + {formatMoney(payment.amount, currency)}
                    </span>
                    <span className="rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11.5px] font-medium text-[#374151]">
                      {payment.method}
                    </span>
                    <span className="text-[12px] text-[#6B7280] tabular-nums">
                      le {formatDateDMY(payment.paidOn)}
                    </span>
                  </div>
                  {payment.note && (
                    <p className="text-[12px] text-[#717784]">{payment.note}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void deletePayment(invoice.id, payment.id)}
                  title="Retirer ce paiement"
                  aria-label="Retirer ce paiement"
                  className="inline-flex h-8 w-fit items-center gap-1 rounded-lg px-2.5 text-[12px] text-[#9CA3AF] transition-all hover:bg-[#FEF2F2] hover:text-[#C81E1E] active:scale-95 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="sm:hidden">Retirer</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modale d'enregistrement d'un acompte / paiement */}
      {paymentModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onClick={() => setPaymentModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-soft-fade w-full max-w-[440px] rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-[0_20px_50px_rgba(17,24,39,0.16)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#F1F2F5] pb-4">
              <div>
                <h2
                  id="payment-modal-title"
                  className="text-[16px] font-semibold text-[#111827]"
                >
                  Enregistrer un acompte / paiement
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#717784] tabular-nums">
                  Reste à payer :{" "}
                  <strong className="text-[#111827]">
                    {formatMoney(invoice.remainingAmount, currency)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="mt-4 space-y-4">
              {payError && (
                <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] font-medium text-[#B91C1C]">
                  {payError}
                </p>
              )}

              {/* Raccourcis rapides : 50 % ou Solde complet */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pay-amount"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Montant encaissé ({currencySymbol}){" "}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPayAmount(
                          String(Math.round(invoice.remainingAmount / 2))
                        )
                      }
                      className="rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11px] font-medium text-[#374151] transition-colors hover:bg-[#E5E7EB] active:scale-95 cursor-pointer"
                    >
                      50 %
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPayAmount(String(invoice.remainingAmount))
                      }
                      className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-medium text-white transition-colors hover:bg-[#27272A] active:scale-95 cursor-pointer"
                    >
                      Solder (100 %)
                    </button>
                  </div>
                </div>
                <MoneyInput
                  id="pay-amount"
                  value={payAmount}
                  currencySymbol={currencySymbol}
                  onValueChange={(raw) => setPayAmount(raw)}
                  placeholder="Ex: 5 000"
                  enterKeyHint="done"
                  wrapperClassName="mt-1.5"
                  inputClassName="h-10.5 text-[16px] font-semibold sm:h-10 sm:text-[14.5px]"
                />
                {Number(payAmount) > 0 &&
                  Number(payAmount) <= invoice.remainingAmount && (
                    <p className="mt-1.5 text-[12px] text-[#6B7280] tabular-nums">
                      Nouveau reste à payer :{" "}
                      <strong className="text-[#111827]">
                        {formatMoney(
                          Math.max(
                            0,
                            invoice.remainingAmount - Math.round(Number(payAmount))
                          ),
                          currency
                        )}
                      </strong>
                    </p>
                  )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pay-method"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Moyen de paiement
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(e.target.value as PaymentMethod)
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] focus:border-[#111827]/40 focus:outline-none"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pay-date"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Date du versement
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* Case Livraison */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] px-3.5 py-2.5">
                <div>
                  <p className="text-[13px] font-medium text-[#111827]">
                    Commande livrée au client
                  </p>
                  <p className="text-[11.5px] text-[#717784]">
                    Ajuste automatiquement le statut (Livré / non Livré)
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={payDelivered}
                  onChange={(e) => setPayDelivered(e.target.checked)}
                  className="h-4 w-4 accent-[#111111]"
                />
              </label>

              <div>
                <label
                  htmlFor="pay-note"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Note (optionnel)
                </label>
                <input
                  id="pay-note"
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ex: Acompte remis à la livraison"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#111827]/40 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  className="inline-flex h-9.5 items-center rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13px] font-medium text-[#374151] transition-all hover:bg-[#F9FAFB] active:scale-[0.97] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9.5 items-center rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.97] cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modale d'envoi WhatsApp avec fichier PDF */}
      <WhatsAppShareDialog
        open={whatsAppModalOpen}
        invoice={invoice}
        company={company}
        priorBalance={priorBalance}
        onClose={() => setWhatsAppModalOpen(false)}
        onNotify={notify}
      />

      {/* Modale de confirmation avant annulation */}
      <ConfirmDialog
        open={cancelConfirmOpen}
        title={`Annuler ${invoice.number} ?`}
        description={`La facture de ${invoice.clientName} sera marquée comme annulée et exclue de vos totaux du tableau de bord.`}
        confirmLabel="Annuler la facture"
        onConfirm={handleCancelConfirm}
        onCancel={() => setCancelConfirmOpen(false)}
      />

      {/* Modale de confirmation avant suppression */}
      <ConfirmDialog
        open={confirmOpen}
        title={`Supprimer ${invoice.number} ?`}
        description={`Cette action supprimera définitivement la facture de ${invoice.clientName} (${formatMoney(invoice.total, currency)}).`}
        confirmLabel="Supprimer définitivement"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
