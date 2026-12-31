"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  NotionClientsIcon,
  NotionOverdueIcon,
  NotionPendingDocIcon,
  NotionWalletIcon,
} from "@/components/ui/notion-icons";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  RecentInvoicesTable,
  type DashboardFilterMode,
} from "@/components/dashboard/recent-invoices-table";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { formatMoney } from "@/lib/money";
import { getGreeting } from "@/lib/greeting";
import { useMockStore, type InvoiceRecord } from "@/lib/mock-store";

type StatKey = "collected" | "pending" | "overdue" | "clients";

const STAT_CONTOUR_RGB: Record<StatKey, string> = {
  collected: "22, 163, 74",
  pending: "217, 119, 6",
  overdue: "220, 38, 38",
  clients: "37, 99, 235",
};

let hasShownInitialDashboardSkeleton = false;

export function DashboardClient() {
  const { userFullName, invoices, clients, company, hydrated } = useMockStore();
  const currency = company.currency;
  const [isLoading, setIsLoading] = useState(!hasShownInitialDashboardSkeleton);
  const [selectedCard, setSelectedCard] = useState<StatKey | null>(null);
  const [focusPulseKey, setFocusPulseKey] = useState(0);
  const resultsSectionRef = useRef<HTMLElement>(null);

  // Affiche le Skeleton Loader au premier chargement, puis transition instantanée lors des retours
  useEffect(() => {
    if (hasShownInitialDashboardSkeleton) return;
    const timer = window.setTimeout(() => {
      hasShownInitialDashboardSkeleton = true;
      setIsLoading(false);
    }, 450);
    return () => window.clearTimeout(timer);
  }, []);

  // Calcul en temps réel des 4 indicateurs ET des listes exactes de factures correspondantes
  const liveData = useMemo(() => {
    let totalCollected = 0;
    let partialCount = 0;
    let pendingAmount = 0;
    let overdueAmount = 0;
    let draftCount = 0;

    const collectedInvoices: InvoiceRecord[] = [];
    const pendingInvoices: InvoiceRecord[] = [];
    const overdueInvoices: InvoiceRecord[] = [];

    for (const inv of invoices) {
      if (inv.status === "draft") {
        draftCount += 1;
        continue;
      }
      if (inv.status === "cancelled") {
        continue;
      }

      const collectedOnInvoice =
        inv.status === "paid_delivered" || inv.status === "paid_not_delivered"
          ? inv.amountPaid > 0
            ? inv.amountPaid
            : inv.total
          : inv.amountPaid;

      if (collectedOnInvoice > 0) {
        totalCollected += collectedOnInvoice;
        collectedInvoices.push(inv);
      }

      if (
        inv.status === "partial_delivered" ||
        inv.status === "partial_not_delivered"
      ) {
        partialCount += 1;
      }

      const remaining =
        inv.status === "paid_delivered" || inv.status === "paid_not_delivered"
          ? 0
          : inv.remainingAmount;

      if (inv.status === "overdue") {
        overdueAmount += remaining > 0 ? remaining : inv.total;
        overdueInvoices.push(inv);
      } else if (remaining > 0) {
        pendingAmount += remaining;
        pendingInvoices.push(inv);
      }
    }

    return {
      totalCollected,
      collectedInvoices,
      partialCount,
      pendingAmount,
      pendingInvoices,
      overdueAmount,
      overdueInvoices,
      draftCount,
      clientsCount: clients.length,
      invoicesCount: invoices.length,
    };
  }, [invoices, clients.length]);

  // Configuration dynamique du tableau selon la carte KPI cliquée
  const tableView = useMemo<{
    mode: DashboardFilterMode;
    invoices: InvoiceRecord[];
    title: string;
    subtitle: string;
    totalSummaryLabel?: string;
    totalSummaryAmount?: number;
    actionHref: string;
    actionLabel: string;
  }>(() => {
    if (selectedCard === "collected") {
      const count = liveData.collectedInvoices.length;
      return {
        mode: "collected",
        invoices: liveData.collectedInvoices,
        title: "Détail du Total Encaissé",
        subtitle: `${count} ${count > 1 ? "factures totalisées" : "facture totalisée"} pour ${formatMoney(liveData.totalCollected, currency)} encaissés.`,
        totalSummaryLabel: `Total encaissé (${count} ${count > 1 ? "factures" : "facture"})`,
        totalSummaryAmount: liveData.totalCollected,
        actionHref: "/invoices",
        actionLabel: "Tout voir",
      };
    }

    if (selectedCard === "pending") {
      const count = liveData.pendingInvoices.length;
      return {
        mode: "pending",
        invoices: liveData.pendingInvoices,
        title: "Factures en Attente de règlement",
        subtitle: `${count} ${count > 1 ? "factures avec solde dû" : "facture avec solde dû"} pour ${formatMoney(liveData.pendingAmount, currency)} restant à encaisser.`,
        totalSummaryLabel: `Total en attente (${count} ${count > 1 ? "factures" : "facture"})`,
        totalSummaryAmount: liveData.pendingAmount,
        actionHref: "/invoices",
        actionLabel: "Tout voir",
      };
    }

    if (selectedCard === "overdue") {
      const count = liveData.overdueInvoices.length;
      return {
        mode: "overdue",
        invoices: liveData.overdueInvoices,
        title: "Factures En Retard",
        subtitle: `${count} ${count > 1 ? "factures échues" : "facture échue"} pour ${formatMoney(liveData.overdueAmount, currency)} en retard.`,
        totalSummaryLabel: `Total en retard (${count} ${count > 1 ? "factures" : "facture"})`,
        totalSummaryAmount: liveData.overdueAmount,
        actionHref: "/invoices",
        actionLabel: "Tout voir",
      };
    }

    if (selectedCard === "clients") {
      return {
        mode: "all",
        invoices,
        title: `Toutes les factures (${liveData.invoicesCount})`,
        subtitle: `Ensemble des factures réparties sur vos ${liveData.clientsCount} ${liveData.clientsCount > 1 ? "clients" : "client"}.`,
        actionHref: "/clients",
        actionLabel: "Voir les clients",
      };
    }

    return {
      mode: "recent",
      invoices: invoices.slice(0, 5),
      title: "Factures Récentes",
      subtitle:
        "Aperçu de vos 5 dernières factures générées. Cliquez sur une carte ci-dessus pour filtrer.",
      actionHref: "/invoices",
      actionLabel: "Tout voir",
    };
  }, [selectedCard, liveData, invoices, currency]);

  if (isLoading || !hydrated) {
    return <DashboardSkeleton />;
  }

  const scrollToResults = () => {
    window.requestAnimationFrame(() => {
      const target = resultsSectionRef.current;
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const toggleCard = (key: StatKey) => {
    const nextKey = selectedCard === key ? null : key;
    setSelectedCard(nextKey);
    if (nextKey !== null) {
      setFocusPulseKey((c) => c + 1);
      scrollToResults();
    }
  };

  const collectedCount = liveData.collectedInvoices.length;
  const pendingCount = liveData.pendingInvoices.length;
  const overdueCount = liveData.overdueInvoices.length;

  const collectedSubtitle =
    collectedCount === 0
      ? "Aucun encaissement enregistré"
      : liveData.partialCount > 0
        ? `${collectedCount} ${collectedCount > 1 ? "factures" : "facture"} (dont ${liveData.partialCount} acompte${liveData.partialCount > 1 ? "s" : ""})`
        : `${collectedCount} ${collectedCount > 1 ? "factures encaissées" : "facture encaissée"}`;

  const pendingSubtitle =
    pendingCount === 0
      ? "Aucun solde en attente"
      : `${pendingCount} ${pendingCount > 1 ? "factures avec solde dû" : "facture avec solde dû"}`;

  const overdueSubtitle =
    overdueCount === 0
      ? "Aucune facture en retard"
      : `${overdueCount} ${overdueCount > 1 ? "factures en retard" : "facture en retard"}`;

  const clientsSubtitle = `${liveData.invoicesCount} ${liveData.invoicesCount > 1 ? "factures" : "facture"}${liveData.draftCount > 0 ? ` · ${liveData.draftCount} brouillon${liveData.draftCount > 1 ? "s" : ""}` : ""}`;

  return (
    <div className="animate-soft-fade space-y-6">
      {/* Salutation principale */}
      <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
        {getGreeting(userFullName)}
      </h1>

      {/* 4 cartes de statistiques cliquables (grille 2×2 compacte sur mobile) */}
      <section
        aria-label="Indicateurs clés"
        className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4"
      >
        <StatCard
          title="Total Encaissé"
          value={formatMoney(liveData.totalCollected, currency)}
          subtitle={collectedSubtitle}
          icon={NotionWalletIcon}
          tone="green"
          selected={selectedCard === "collected"}
          onSelect={() => toggleCard("collected")}
        />

        <StatCard
          title="Factures en Attente"
          value={formatMoney(liveData.pendingAmount, currency)}
          subtitle={pendingSubtitle}
          icon={NotionPendingDocIcon}
          tone="orange"
          selected={selectedCard === "pending"}
          onSelect={() => toggleCard("pending")}
        />

        <StatCard
          title="En Retard"
          value={formatMoney(liveData.overdueAmount, currency)}
          subtitle={overdueSubtitle}
          icon={NotionOverdueIcon}
          tone="red"
          highlightDanger={liveData.overdueAmount > 0}
          selected={selectedCard === "overdue"}
          onSelect={() => toggleCard("overdue")}
        />

        <StatCard
          title="Clients"
          value={String(liveData.clientsCount)}
          subtitle={clientsSubtitle}
          icon={NotionClientsIcon}
          tone="blue"
          selected={selectedCard === "clients"}
          onSelect={() => toggleCard("clients")}
        />
      </section>

      {/* Tableau dynamique : 5 dernières factures ou détail exact de la carte sélectionnée */}
      <section
        ref={resultsSectionRef}
        aria-label={tableView.title}
        className="scroll-mt-32 sm:scroll-mt-24"
      >
        <RecentInvoicesTable
          invoices={tableView.invoices}
          mode={tableView.mode}
          title={tableView.title}
          subtitle={tableView.subtitle}
          totalSummaryLabel={tableView.totalSummaryLabel}
          totalSummaryAmount={tableView.totalSummaryAmount}
          actionHref={tableView.actionHref}
          actionLabel={tableView.actionLabel}
          focusPulseKey={focusPulseKey}
          focusContourRgb={
            selectedCard ? STAT_CONTOUR_RGB[selectedCard] : "17, 24, 39"
          }
          onResetFilter={() => setSelectedCard(null)}
        />
      </section>
    </div>
  );
}
