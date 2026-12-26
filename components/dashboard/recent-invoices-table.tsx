"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  STATUS_CONFIG,
  StatusBadge,
} from "@/components/invoices/status-badge";
import { InvoiceRowStatusMenu } from "@/components/invoices/invoice-row-status-menu";
import { useGlobalSearch } from "@/components/layout/search-context";
import { useMockStore } from "@/lib/mock-store";
import { formatDateDMY } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  rankBySearch,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";
import type { MockInvoice } from "@/lib/mock-dashboard-data";
import { cn } from "@/lib/utils";

export type DashboardFilterMode =
  | "recent"
  | "collected"
  | "pending"
  | "overdue"
  | "all";

interface RecentInvoicesTableProps {
  invoices: MockInvoice[];
  mode?: DashboardFilterMode;
  title?: string;
  subtitle?: string;
  totalSummaryLabel?: string;
  totalSummaryAmount?: number;
  actionHref?: string;
  actionLabel?: string;
  onResetFilter?: () => void;
  focusPulseKey?: number;
  focusContourRgb?: string;
}

function getDisplayedAmountInfo(
  invoice: MockInvoice,
  mode: DashboardFilterMode,
  currency: string
): { primaryAmount: number; caption?: string; toneClass?: string } {
  if (mode === "collected") {
    const collected =
      invoice.status === "paid_delivered" ||
      invoice.status === "paid_not_delivered"
        ? invoice.amountPaid > 0
          ? invoice.amountPaid
          : invoice.total
        : invoice.amountPaid;

    if (collected < invoice.total) {
      return {
        primaryAmount: collected,
        caption: `Acompte sur ${formatMoney(invoice.total, currency)}`,
        toneClass: "text-[#15803D]",
      };
    }
    return { primaryAmount: collected, toneClass: "text-[#15803D]" };
  }

  if (mode === "pending") {
    const remaining = invoice.remainingAmount;
    if (invoice.amountPaid > 0 && remaining > 0) {
      return {
        primaryAmount: remaining,
        caption: `Reste sur ${formatMoney(invoice.total, currency)}`,
        toneClass: "text-[#C25E00]",
      };
    }
    return { primaryAmount: remaining, toneClass: "text-[#111827]" };
  }

  if (mode === "overdue") {
    const overdue =
      invoice.remainingAmount > 0 ? invoice.remainingAmount : invoice.total;
    return {
      primaryAmount: overdue,
      caption:
        invoice.amountPaid > 0
          ? `Reste sur ${formatMoney(invoice.total, currency)}`
          : undefined,
      toneClass: "text-[#B91C1C]",
    };
  }

  return {
    primaryAmount: invoice.total,
    caption:
      invoice.amountPaid > 0 && invoice.remainingAmount > 0
        ? `Reste ${formatMoney(invoice.remainingAmount, currency)}`
        : undefined,
  };
}

interface MobileInvoiceCardProps {
  invoice: MockInvoice;
  mode: DashboardFilterMode;
  currency: string;
  selected: boolean;
  onSelect: () => void;
}

function MobileInvoiceCard({
  invoice,
  mode,
  currency,
  selected,
  onSelect,
}: MobileInvoiceCardProps) {
  const [tapCount, setTapCount] = useState(0);
  const [isPressed, setIsPressed] = useState(false);
  const statusStyle = STATUS_CONFIG[invoice.status];
  const amountInfo = getDisplayedAmountInfo(invoice, mode, currency);

  const handleTap = () => {
    setTapCount((c) => c + 1);
    onSelect();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onPointerDown={() => setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onClick={(e) => {
        e.stopPropagation();
        handleTap();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTap();
        }
      }}
      className={cn(
        "relative cursor-pointer select-none rounded-xl border bg-white p-4 transition-all duration-150",
        selected
          ? statusStyle.activeBorderClass
          : "border-[#EAECEF] hover:border-[#D5D9E0]",
        isPressed && "scale-[0.98] bg-[#FAFAFB]"
      )}
    >
      {tapCount > 0 && (
        <span
          key={tapCount}
          aria-hidden="true"
          style={{ "--contour-rgb": statusStyle.contourRgb } as CSSProperties}
          className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium text-[#111827]">
            {invoice.clientName}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-[#717784]">
            {invoice.clientEmail}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <StatusBadge status={invoice.status} />
          <InvoiceRowStatusMenu
            invoiceId={invoice.id}
            currentStatus={invoice.status}
            invoiceNumber={invoice.number}
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#F3F4F6] pt-2.5 text-[12.5px] text-[#6B7280]">
        <span className="truncate tabular-nums">
          {amountInfo.caption
            ? amountInfo.caption
            : `${invoice.number} · ${formatDateDMY(invoice.issueDate)}`}
        </span>
        <span
          className={cn(
            "ml-2 shrink-0 text-[13.5px] font-semibold tabular-nums",
            amountInfo.toneClass ?? "text-[#111827]"
          )}
        >
          {formatMoney(amountInfo.primaryAmount, currency)}
        </span>
      </div>
    </div>
  );
}

export function RecentInvoicesTable({
  invoices,
  mode = "recent",
  title = "Factures Récentes",
  subtitle = "Aperçu de vos 5 dernières factures générées.",
  totalSummaryLabel,
  totalSummaryAmount,
  actionHref = "/invoices",
  actionLabel = "Tout voir",
  onResetFilter,
  focusPulseKey = 0,
  focusContourRgb = "17, 24, 39",
}: RecentInvoicesTableProps) {
  const router = useRouter();
  const { company } = useMockStore();
  const currency = company.currency;
  const { query, setQuery } = useGlobalSearch();
  const [cardTapCount, setCardTapCount] = useState(0);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    null
  );

  const filteredInvoices = useMemo(
    () =>
      rankBySearch(invoices, query, (inv, q) =>
        Math.max(
          scorePrimaryField(inv.clientName, q),
          scoreSecondaryField(inv.number, q),
          scoreSecondaryField(inv.clientEmail, q)
        )
      ),
    [invoices, query]
  );

  const amountColumnLabel =
    mode === "collected"
      ? "Montant encaissé"
      : mode === "pending"
        ? "Reste à payer"
        : mode === "overdue"
          ? "Montant en retard"
          : "Montant";

  return (
    <Card
      onClick={() => setCardTapCount((c) => c + 1)}
      className="relative border-[#E5E7EB] bg-white shadow-none transition-colors duration-200 hover:border-[#D5D9E0]"
    >
      {(cardTapCount > 0 || focusPulseKey > 0) && (
        <span
          key={`${focusPulseKey}-${cardTapCount}`}
          aria-hidden="true"
          style={{ "--contour-rgb": focusContourRgb } as CSSProperties}
          className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
        />
      )}

      {/* En-tête de la carte */}
      <div className="flex flex-col gap-3 px-4.5 pt-5 pb-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-6 sm:pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#111827]">
              {title}
            </h2>
            {mode !== "recent" && onResetFilter && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetFilter();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11.5px] font-medium text-[#4B5563] transition-all hover:bg-[#E5E7EB] hover:text-[#111827] active:scale-95 cursor-pointer"
              >
                Fermer le filtre
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <p className="mt-1 text-[13px] text-[#717784]">{subtitle}</p>
        </div>

        <Link
          href={actionHref}
          onClick={(e) => e.stopPropagation()}
          className="group inline-flex h-8.5 w-fit items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-[12.5px] font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.96]"
        >
          {actionLabel}
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-active:scale-90" />
        </Link>
      </div>

      {filteredInvoices.length === 0 ? (
        <div className="border-t border-[#F1F2F5] px-6 py-12 text-center">
          <p className="text-[14px] font-medium text-[#111827]">
            {query
              ? `Aucune facture trouvée pour « ${query} »`
              : "Aucune facture dans cette catégorie."}
          </p>
          {query ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setQuery("");
              }}
              className="mt-3 text-[13px] font-medium text-[#525866] underline underline-offset-4 hover:text-[#111827] cursor-pointer"
            >
              Effacer la recherche
            </button>
          ) : (
            onResetFilter && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetFilter();
                }}
                className="mt-3 text-[13px] font-medium text-[#525866] underline underline-offset-4 hover:text-[#111827] cursor-pointer"
              >
                Revenir aux factures récentes
              </button>
            )
          )}
        </div>
      ) : (
        <>
          {/* Tableau Desktop & Tablette */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#EFEFF2] text-[12.5px] font-medium text-[#6B7280]">
                  <th className="py-3.5 pl-6 pr-4 font-medium">Client</th>
                  <th className="px-4 py-3.5 font-medium">Numéro</th>
                  <th className="px-4 py-3.5 font-medium">Date</th>
                  <th className="px-4 py-3.5 font-medium">Statut</th>
                  <th className="py-3.5 pl-4 pr-3 text-right font-medium">
                    {amountColumnLabel}
                  </th>
                  <th className="w-12 py-3.5 pl-1 pr-4 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5] text-[13.5px]">
                {filteredInvoices.map((invoice) => {
                  const isRowSelected = selectedInvoiceId === invoice.id;
                  const amountInfo = getDisplayedAmountInfo(invoice, mode, currency);

                  return (
                    <tr
                      key={invoice.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedInvoiceId(invoice.id);
                        setCardTapCount((c) => c + 1);
                        router.push(`/invoices/${invoice.id}`);
                      }}
                      className={cn(
                        "cursor-pointer transition-colors duration-100",
                        isRowSelected ? "bg-[#F5F6F8]" : "hover:bg-[#FAFAFB]"
                      )}
                    >
                      <td className="py-4 pl-6 pr-4">
                        <p className="font-medium text-[#111827]">
                          {invoice.clientName}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[#717784]">
                          {invoice.clientEmail}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-[#6B7280] tabular-nums whitespace-nowrap">
                        {invoice.number}
                      </td>

                      <td className="px-4 py-4 text-[#6B7280] tabular-nums whitespace-nowrap">
                        {formatDateDMY(invoice.issueDate)}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <StatusBadge status={invoice.status} />
                      </td>

                      <td className="py-4 pl-4 pr-3 text-right whitespace-nowrap">
                        <p
                          className={cn(
                            "font-semibold tabular-nums",
                            amountInfo.toneClass ?? "text-[#111827]"
                          )}
                        >
                          {formatMoney(amountInfo.primaryAmount, currency)}
                        </p>
                        {amountInfo.caption && (
                          <p className="mt-0.5 text-[11.5px] font-medium text-[#6B7280] tabular-nums">
                            {amountInfo.caption}
                          </p>
                        )}
                      </td>

                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="py-4 pl-1 pr-4 text-right whitespace-nowrap"
                      >
                        <InvoiceRowStatusMenu
                          invoiceId={invoice.id}
                          currentStatus={invoice.status}
                          invoiceNumber={invoice.number}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {totalSummaryLabel && typeof totalSummaryAmount === "number" && (
                <tfoot>
                  <tr className="border-t border-[#E5E7EB] bg-[#FAFAFA] text-[13.5px]">
                    <td
                      colSpan={4}
                      className="py-3.5 pl-6 pr-4 font-medium text-[#4B5563]"
                    >
                      {totalSummaryLabel}
                    </td>
                    <td className="py-3.5 pl-4 pr-3 text-right font-bold text-[#111827] tabular-nums">
                      {formatMoney(totalSummaryAmount, currency)}
                    </td>
                    <td className="py-3.5 pl-1 pr-4" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Cartes tactiles dédiées sur Mobile (< md) avec effet contour au tap */}
          <div className="space-y-3 border-t border-[#F1F2F5] bg-[#FAFAFA]/70 p-3.5 md:hidden">
            {filteredInvoices.map((invoice) => (
              <MobileInvoiceCard
                key={invoice.id}
                invoice={invoice}
                mode={mode}
                currency={currency}
                selected={selectedInvoiceId === invoice.id}
                onSelect={() => {
                  setSelectedInvoiceId(invoice.id);
                  router.push(`/invoices/${invoice.id}`);
                }}
              />
            ))}

            {totalSummaryLabel && typeof totalSummaryAmount === "number" && (
              <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-[13px]">
                <span className="font-medium text-[#4B5563]">
                  {totalSummaryLabel}
                </span>
                <span className="font-bold text-[#111827] tabular-nums">
                  {formatMoney(totalSummaryAmount, currency)}
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
