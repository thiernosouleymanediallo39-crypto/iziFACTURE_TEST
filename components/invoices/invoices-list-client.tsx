"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronRight, Download, Plus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  STATUS_CONFIG,
  StatusBadge,
} from "@/components/invoices/status-badge";
import { InvoiceRowStatusMenu } from "@/components/invoices/invoice-row-status-menu";
import { NotionInvoicesIcon, NotionSearchIcon } from "@/components/ui/notion-icons";
import { useGlobalSearch } from "@/components/layout/search-context";
import { useMockStore, type InvoiceRecord } from "@/lib/mock-store";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import {
  getClientPriorUnpaidSummary,
  type ClientPriorBalanceSummary,
} from "@/lib/client-balance";
import { downloadInvoicesCsv } from "@/lib/export-csv";
import { formatDateDMY } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  rankBySearch,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | InvoiceDisplayStatus;

const STATUS_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "Tous" },
  { key: "draft", label: "Brouillon" },
  { key: "sent", label: "Envoyée" },
  { key: "paid_delivered", label: "Payé Livré" },
  { key: "paid_not_delivered", label: "Payé non Livré" },
  { key: "partial_delivered", label: "Acompte · Livré" },
  { key: "partial_not_delivered", label: "Acompte · non Livré" },
  { key: "delivered_not_paid", label: "Livré non Payé" },
  { key: "overdue", label: "En retard" },
  { key: "cancelled", label: "Annulée" },
];

function MobileInvoiceRowCard({
  invoice,
  currency,
  priorBalance,
  onOpen,
}: {
  invoice: InvoiceRecord;
  currency: string;
  priorBalance: ClientPriorBalanceSummary;
  onOpen: () => void;
}) {
  const [tapCount, setTapCount] = useState(0);
  const [pressed, setPressed] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onClick={() => {
        setTapCount((c) => c + 1);
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "relative cursor-pointer select-none rounded-xl border border-[#EAECEF] bg-white p-4 transition-all duration-150 hover:border-[#D5D9E0]",
        pressed && "scale-[0.98] bg-[#FAFAFB]"
      )}
    >
      {tapCount > 0 && (
        <span
          key={tapCount}
          aria-hidden="true"
          style={
            {
              "--contour-rgb": STATUS_CONFIG[invoice.status].contourRgb,
            } as CSSProperties
          }
          className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-medium text-[#111827]">
            {invoice.clientName}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-[#717784]">
            {invoice.number} · Émise le {formatDateDMY(invoice.issueDate)}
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

      <div className="mt-3 flex items-center justify-between border-t border-[#F3F4F6] pt-2.5 text-[12.5px]">
        <span
          className={cn(
            "tabular-nums",
            invoice.status === "overdue" ? "font-medium text-[#B91C1C]" : "text-[#6B7280]"
          )}
        >
          {invoice.amountPaid > 0 && invoice.remainingAmount > 0
            ? `Reste ${formatMoney(invoice.remainingAmount, currency)}`
            : `Échéance ${formatDateDMY(invoice.dueDate)}`}
        </span>
        <span className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#111827] tabular-nums">
          {formatMoney(invoice.total, currency)}
          <ChevronRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
        </span>
      </div>

      {priorBalance.totalRemaining > 0 && (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 py-1.5 text-[11.5px] text-[#5B21B6]">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#7C3AED]" />
            <span className="truncate">
              {priorBalance.label} :{" "}
              {formatMoney(priorBalance.totalRemaining, currency)}
            </span>
          </span>
          <span className="shrink-0 font-semibold tabular-nums">
            Cumul {formatMoney(priorBalance.cumulativeTotalDue, currency)}
          </span>
        </div>
      )}
    </div>
  );
}

export function InvoicesListClient() {
  const router = useRouter();
  const { invoices, company, notify } = useMockStore();
  const currency = company.currency;
  const { query: globalQuery } = useGlobalSearch();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [clientQuery, setClientQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchTapCount, setSearchTapCount] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(
    () => ({
      all: invoices.length,
      draft: invoices.filter((i) => i.status === "draft").length,
      sent: invoices.filter((i) => i.status === "sent").length,
      paid_delivered: invoices.filter((i) => i.status === "paid_delivered")
        .length,
      paid_not_delivered: invoices.filter(
        (i) => i.status === "paid_not_delivered"
      ).length,
      partial_delivered: invoices.filter(
        (i) => i.status === "partial_delivered"
      ).length,
      partial_not_delivered: invoices.filter(
        (i) => i.status === "partial_not_delivered"
      ).length,
      delivered_not_paid: invoices.filter(
        (i) => i.status === "delivered_not_paid"
      ).length,
      overdue: invoices.filter((i) => i.status === "overdue").length,
      cancelled: invoices.filter((i) => i.status === "cancelled").length,
    }),
    [invoices]
  );

  const effectiveQuery = clientQuery.trim() ? clientQuery : globalQuery;

  const priorBalanceByInvoiceId = useMemo(() => {
    const map: Record<string, ClientPriorBalanceSummary> = {};
    for (const inv of invoices) {
      map[inv.id] = getClientPriorUnpaidSummary(invoices, inv);
    }
    return map;
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const byStatus =
      statusFilter === "all"
        ? invoices
        : invoices.filter((inv) => inv.status === statusFilter);

    return rankBySearch(byStatus, effectiveQuery, (inv, q) =>
      Math.max(
        scorePrimaryField(inv.clientName, q),
        scoreSecondaryField(inv.number, q),
        scoreSecondaryField(inv.clientEmail, q)
      )
    );
  }, [invoices, statusFilter, effectiveQuery]);

  return (
    <div className="animate-soft-fade space-y-6">
      {/* En-tête de page */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
            Factures
          </h1>
          <p className="mt-1 text-[13px] text-[#717784]">
            Gérez vos factures émises, brouillons et encaissements ({currency}).
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <button
            type="button"
            disabled={filteredInvoices.length === 0}
            onClick={() => {
              downloadInvoicesCsv(filteredInvoices, currency);
              notify(
                `Export CSV téléchargé (${filteredInvoices.length} ${filteredInvoices.length > 1 ? "factures" : "facture"}).`,
                "info"
              );
            }}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111827] transition-all duration-150 hover:border-[#D1D5DB] hover:bg-[#F9FAFB] active:scale-[0.97] disabled:opacity-50 sm:h-9.5 sm:px-3.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#4B5563]" />
            Exporter CSV
          </button>

          <Link
            href="/invoices/new"
            className="group inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-3 text-[13px] font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.97] sm:h-9.5 sm:w-fit sm:px-4"
          >
            <Plus className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
            Nouvelle facture
          </Link>
        </div>
      </div>

      {/* Carte principale : filtres + recherche + tableau */}
      <Card className="overflow-hidden border-[#E5E7EB] bg-white shadow-none">
        {/* Barre de filtres & recherche par client */}
        <div className="flex flex-col gap-3 border-b border-[#EFEFF2] px-4.5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Filtres par statut (défilement horizontal tactile sur mobile) */}
          <div
            role="tablist"
            aria-label="Filtrer les factures par statut"
            className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          >
            {STATUS_FILTERS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150 active:scale-[0.96] cursor-pointer",
                    active
                      ? "bg-[#111111] text-white shadow-[0_1px_2px_rgba(0,0,0,0.14)]"
                      : "bg-[#F3F4F6] text-[#525866] hover:bg-[#E5E7EB]/80 hover:text-[#111827]"
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[11px] tabular-nums",
                      active
                        ? "bg-white/15 text-white"
                        : "bg-white text-[#6B7280]"
                    )}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Barre de recherche par nom de client */}
          <div
            onClick={() => {
              setSearchTapCount((c) => c + 1);
              searchRef.current?.focus();
            }}
            className={cn(
              "group relative flex w-full items-center rounded-xl transition-all duration-200 ease-out lg:w-[270px]",
              searchFocused &&
                "lg:w-[310px] ring-2 ring-[#111827]/12 shadow-[0_2px_10px_rgba(17,24,39,0.06)]"
            )}
          >
            <span
              key={searchTapCount > 0 ? `inv-search-${searchTapCount}` : "inv-search-idle"}
              className={cn(
                "pointer-events-none absolute left-1.5 z-10 flex h-6.5 w-6.5 items-center justify-center rounded-lg transition-all duration-200",
                searchFocused
                  ? "bg-[#111111] text-white"
                  : "bg-[#EFEFF2] text-[#6B7280]"
              )}
            >
              <span
                className={cn(
                  "inline-flex transition-transform duration-200",
                  searchFocused ? "scale-[1.24]" : "scale-100",
                  searchFocused && searchTapCount > 0 && "animate-loupe-zoom"
                )}
              >
                <NotionSearchIcon className="h-3.5 w-3.5" />
              </span>
            </span>

            <input
              ref={searchRef}
              type="text"
              value={clientQuery}
              onFocus={() => {
                setSearchFocused(true);
                setSearchTapCount((c) => c + 1);
              }}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setClientQuery(e.target.value)}
              placeholder="Rechercher par nom de client..."
              aria-label="Rechercher par nom de client"
              className={cn(
                "h-10 w-full rounded-xl border pl-10 pr-8 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-all focus:outline-none sm:h-9.5 sm:text-[13px]",
                searchFocused
                  ? "border-[#111827]/30 bg-white"
                  : "border-[#E5E7EB] bg-[#F8F9FA] hover:border-[#D1D5DB] hover:bg-white"
              )}
            />

            {clientQuery && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setClientQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Effacer la recherche"
                className="absolute right-2 inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* État vide */}
        {filteredInvoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] text-[#6B7280]">
              <NotionInvoicesIcon className="h-5.5 w-5.5" />
            </span>
            <p className="mt-3.5 text-[14.5px] font-medium text-[#111827]">
              Aucune facture trouvée
            </p>
            <p className="mt-1 text-[13px] text-[#717784]">
              Essayez un autre filtre de statut ou créez une nouvelle facture.
            </p>
            {(statusFilter !== "all" || clientQuery) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setClientQuery("");
                }}
                className="mt-4 inline-flex h-8.5 items-center rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-[12.5px] font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Tableau Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#EFEFF2] text-[12.5px] font-medium text-[#6B7280]">
                    <th className="py-3.5 pl-6 pr-4 font-medium">Client</th>
                    <th className="px-4 py-3.5 font-medium">Numéro</th>
                    <th className="px-4 py-3.5 font-medium">Émission</th>
                    <th className="px-4 py-3.5 font-medium">Échéance</th>
                    <th className="px-4 py-3.5 font-medium">Statut</th>
                    <th className="py-3.5 pl-4 pr-3 text-right font-medium">
                      Montant
                    </th>
                    <th className="w-12 py-3.5 pl-1 pr-4 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F5] text-[13.5px]">
                  {filteredInvoices.map((invoice) => {
                    const prior = priorBalanceByInvoiceId[invoice.id];
                    const hasPrior = Boolean(prior && prior.totalRemaining > 0);
                    return (
                      <tr
                        key={invoice.id}
                        onClick={() => router.push(`/invoices/${invoice.id}`)}
                        className="group cursor-pointer transition-colors duration-100 hover:bg-[#FAFAFB]"
                      >
                        <td className="py-4 pl-6 pr-4">
                          <p className="font-medium text-[#111827] group-hover:underline group-hover:underline-offset-2">
                            {invoice.clientName}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[#717784]">
                            {invoice.clientEmail}
                          </p>
                          {hasPrior && prior && (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-[11px] font-medium text-[#5B21B6] ring-1 ring-inset ring-[#7C3AED]/20 tabular-nums">
                              <AlertCircle className="h-3 w-3 shrink-0 text-[#7C3AED]" />
                              {prior.label} :{" "}
                              {formatMoney(prior.totalRemaining, currency)}
                              {prior.invoices.length === 1
                                ? ` (${prior.invoices[0].number})`
                                : ` (${prior.invoices.length} factures)`}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-[#6B7280] tabular-nums whitespace-nowrap">
                          {invoice.number}
                        </td>

                        <td className="px-4 py-4 text-[#6B7280] tabular-nums whitespace-nowrap">
                          {formatDateDMY(invoice.issueDate)}
                        </td>

                        <td
                          className={cn(
                            "px-4 py-4 tabular-nums whitespace-nowrap",
                            invoice.status === "overdue"
                              ? "font-medium text-[#B91C1C]"
                              : "text-[#6B7280]"
                          )}
                        >
                          {formatDateDMY(invoice.dueDate)}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <StatusBadge status={invoice.status} />
                        </td>

                        <td className="py-4 pl-4 pr-3 text-right whitespace-nowrap">
                          <p className="font-semibold text-[#111827] tabular-nums">
                            {formatMoney(invoice.total, currency)}
                          </p>
                          {invoice.amountPaid > 0 &&
                            invoice.remainingAmount > 0 && (
                              <p className="mt-0.5 text-[11.5px] font-medium text-[#6D28D9] tabular-nums">
                                Payé {formatMoney(invoice.amountPaid, currency)}{" "}
                                · Reste{" "}
                                {formatMoney(invoice.remainingAmount, currency)}
                              </p>
                            )}
                          {hasPrior && prior && (
                            <p className="mt-0.5 text-[11.5px] font-semibold text-[#5B21B6] tabular-nums">
                              + {formatMoney(prior.totalRemaining, currency)}{" "}
                              antérieur · Cumul{" "}
                              {formatMoney(prior.cumulativeTotalDue, currency)}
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
              </table>
            </div>

            {/* Cartes tactiles sur Mobile */}
            <div className="space-y-3 bg-[#FAFAFA]/70 p-3.5 md:hidden">
              {filteredInvoices.map((invoice) => (
                <MobileInvoiceRowCard
                  key={invoice.id}
                  invoice={invoice}
                  currency={currency}
                  priorBalance={priorBalanceByInvoiceId[invoice.id]}
                  onOpen={() => router.push(`/invoices/${invoice.id}`)}
                />
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
