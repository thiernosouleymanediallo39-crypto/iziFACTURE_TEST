"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  FilePlus2,
  Keyboard,
  Lightbulb,
  Mail,
  MessageCircle,
  Settings,
  Sparkles,
  UserPlus,
  Wallet,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/invoices/status-badge";
import { useGlobalSearch } from "@/components/layout/search-context";
import {
  HELP_FAQ_ITEMS,
  HELP_GUIDES,
  HELP_JUMP_EVENT,
  type HelpGuideKey,
  type HelpJumpDetail,
} from "@/lib/help-faq";
import { useMockStore } from "@/lib/mock-store";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import {
  rankBySearch,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";
import { cn } from "@/lib/utils";

const GUIDE_ICONS: Record<HelpGuideKey, typeof FilePlus2> = {
  invoice: FilePlus2,
  client: UserPlus,
  payments: Wallet,
  setup: Settings,
};

const STATUS_LEGEND: Array<{ status: InvoiceDisplayStatus; note: string }> = [
  { status: "draft", note: "En préparation, non comptée dans vos totaux" },
  { status: "sent", note: "Transmise au client, en attente de règlement" },
  { status: "paid_delivered", note: "100 % payée et commande livrée" },
  { status: "paid_not_delivered", note: "100 % payée, livraison en attente" },
  { status: "partial_delivered", note: "Acompte reçu et commande déjà livrée" },
  { status: "partial_not_delivered", note: "Acompte reçu, commande non livrée" },
  { status: "delivered_not_paid", note: "Livrée au client, règlement attendu" },
  { status: "overdue", note: "Date d'échéance dépassée" },
  { status: "cancelled", note: "Annulée sans paiement, exclue des totaux" },
];

const SHORTCUTS = [
  {
    keys: ["⌘K", "Ctrl+K"],
    label: "Activer la recherche contextuelle de la fenêtre ouverte",
  },
  {
    keys: ["Entrée"],
    label: "Dans une facture : Produit → Quantité → Prix → Produit suivant",
  },
  {
    keys: ["↑", "↓"],
    label: "Naviguer rapidement dans les suggestions de recherche",
  },
  {
    keys: ["Échap"],
    label: "Fermer un panneau de recherche ou une fenêtre modale",
  },
];

export function HelpPageClient() {
  const { query: globalQuery } = useGlobalSearch();
  const { company, clients, invoices, savedProducts } = useMockStore();

  const [activeGuideKey, setActiveGuideKey] = useState<HelpGuideKey>("invoice");
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    HELP_FAQ_ITEMS[0]?.id ?? null
  );
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [ctaTap, setCtaTap] = useState(0);

  // Écoute les sauts depuis la barre de recherche du haut sur /help
  useEffect(() => {
    let timer: number | undefined;
    const handleJump = (event: Event) => {
      const detail = (event as CustomEvent<HelpJumpDetail>).detail;
      if (!detail) return;

      if (detail.guideKey) {
        setActiveGuideKey(detail.guideKey);
        setHighlightedId(`guide-${detail.guideKey}`);
        window.setTimeout(() => {
          const el = document.getElementById("help-playbooks-card");
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 50);
      } else if (detail.faqId) {
        setOpenFaqId(detail.faqId);
        setHighlightedId(detail.faqId);
        window.setTimeout(() => {
          const el = document.getElementById(detail.faqId!);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
      }

      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setHighlightedId(null), 1800);
    };

    window.addEventListener(HELP_JUMP_EVENT, handleJump);
    return () => {
      window.removeEventListener(HELP_JUMP_EVENT, handleJump);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Liste de démarrage dynamique basée sur les vraies données de l'utilisateur
  const onboardingSteps = useMemo(() => {
    const hasCompanySetup = Boolean(
      company.name.trim() &&
        (company.logoDataUrl || company.waveNumber || company.orangeMoneyNumber)
    );
    const hasClients = clients.length > 0;
    const hasInvoices = invoices.length > 0;
    const hasProducts = savedProducts.length > 0;

    return [
      {
        id: "step-company",
        done: hasCompanySetup,
        label: "Configurer votre entreprise",
        sub: company.logoDataUrl
          ? `${company.name} · Logo actif`
          : "Logo, NINEA/RCCM et numéros Wave / OM",
        href: "/settings",
        action: "Paramètres",
      },
      {
        id: "step-client",
        done: hasClients,
        label: "Ajouter vos clients",
        sub: hasClients
          ? `${clients.length} ${clients.length > 1 ? "clients enregistrés" : "client enregistré"}`
          : "Particuliers ou entreprises avec n° WhatsApp",
        href: "/clients",
        action: "Clients",
      },
      {
        id: "step-invoice",
        done: hasInvoices,
        label: "Créer votre première facture",
        sub: hasInvoices
          ? `${invoices.length} ${invoices.length > 1 ? "factures créées" : "facture créée"}`
          : "Aperçu A4, remise, acompte et export PDF",
        href: "/invoices/new",
        action: "Facturer",
      },
      {
        id: "step-products",
        done: hasProducts,
        label: "Alimenter votre catalogue",
        sub: hasProducts
          ? `${savedProducts.length} produits mémorisés`
          : "Proposés dès la première lettre en facture",
        href: "/products",
        action: "Produits",
      },
    ];
  }, [company, clients.length, invoices.length, savedProducts.length]);

  const completedCount = onboardingSteps.filter((s) => s.done).length;
  const progressPercent = Math.round(
    (completedCount / onboardingSteps.length) * 100
  );

  const activeGuide =
    HELP_GUIDES.find((g) => g.key === activeGuideKey) ?? HELP_GUIDES[0];
  const ActiveGuideIcon = GUIDE_ICONS[activeGuide.key];

  const filteredFaq = useMemo(
    () =>
      rankBySearch(HELP_FAQ_ITEMS, globalQuery, (item, q) =>
        Math.max(
          scorePrimaryField(item.question, q),
          scoreSecondaryField(item.category, q),
          scoreSecondaryField(item.answer, q),
          scoreSecondaryField(item.keywords, q)
        )
      ),
    [globalQuery]
  );

  return (
    <div className="animate-soft-fade space-y-6">
      {/* En-tête + raccourcis d'action immédiats */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
            Aide et Support
          </h1>
          <p className="mt-1 text-[13px] text-[#717784]">
            Guides étape par étape pour créer vos clients, émettre vos factures
            et encaisser plus vite.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/clients"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-[13px] font-medium text-[#111827] transition-all hover:border-[#D1D5DB] hover:bg-[#F9FAFB] active:scale-[0.97]"
          >
            <UserPlus className="h-3.5 w-3.5 text-[#4B5563]" />
            Ajouter un client
          </Link>
          <Link
            href="/invoices/new"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-[13px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.97]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Nouvelle facture
          </Link>
        </div>
      </div>

      {/* Checklist de prise en main connectée en direct aux données de l'entreprise */}
      <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111111] text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#111827]">
                Démarrer avec IziFacture
              </h2>
              <p className="text-[12px] text-[#717784]">
                {completedCount} sur {onboardingSteps.length} étapes complétées
                sur votre espace.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:w-56">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFEFF2]">
              <div
                className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-[12px] font-semibold text-[#111827] tabular-nums">
              {progressPercent} %
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {onboardingSteps.map((step, index) => (
            <Link
              key={step.id}
              href={step.href}
              className={cn(
                "group flex items-start gap-3 rounded-xl border p-3.5 transition-all duration-150 active:scale-[0.98]",
                step.done
                  ? "border-[#E5E7EB] bg-[#FAFAFA]/80 hover:border-[#D1D5DB] hover:bg-white"
                  : "border-[#111111]/15 bg-white hover:border-[#111111]/35 hover:shadow-[0_4px_12px_rgba(17,24,39,0.05)]"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold",
                  step.done
                    ? "bg-[#E6F7ED] text-[#15803D]"
                    : "bg-[#111111] text-white"
                )}
              >
                {step.done ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[#111827]">
                  {step.label}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] text-[#6B7280]">
                  {step.sub}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#111827] group-hover:translate-x-0.5 transition-transform">
                  {step.action}
                  <ArrowRight className="h-3 w-3 text-[#6B7280]" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Card>

      {/* Guides pratiques pas-à-pas interactifs (le cœur de la page Aide) */}
      <Card
        id="help-playbooks-card"
        className={cn(
          "overflow-hidden border-[#E5E7EB] bg-white shadow-none transition-all duration-200",
          highlightedId?.startsWith("guide-") &&
            "ring-2 ring-[#111827]/15 border-[#111111]/30"
        )}
      >
        <div className="border-b border-[#EFEFF2] px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4.5 w-4.5 text-[#111827]" />
              <div>
                <h2 className="text-[15.5px] font-semibold text-[#111827]">
                  Guides pratiques étape par étape
                </h2>
                <p className="text-[12.5px] text-[#717784]">
                  Choisissez une opération pour suivre la méthode exacte de A à
                  Z.
                </p>
              </div>
            </div>

            {/* Onglets des 4 grands parcours métiers */}
            <div
              role="tablist"
              aria-label="Choisir un guide pratique"
              className="grid grid-cols-2 gap-1 rounded-xl border border-[#EAECEF] bg-[#F3F4F6] p-1 sm:inline-grid sm:grid-cols-4"
            >
              {HELP_GUIDES.map((guide) => {
                const Icon = GUIDE_ICONS[guide.key];
                const active = activeGuideKey === guide.key;
                return (
                  <button
                    key={guide.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveGuideKey(guide.key)}
                    className={cn(
                      "flex h-8.5 items-center justify-center gap-1.5 rounded-lg px-3 text-[12px] font-medium transition-all duration-150 cursor-pointer",
                      active
                        ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                        : "text-[#6B7280] hover:text-[#111827]"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{guide.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Contenu du guide sélectionné */}
        <div
          key={activeGuide.key}
          className="animate-soft-fade grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-12"
        >
          {/* Colonne gauche : les étapes numérotées */}
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#111827]">
                    <ActiveGuideIcon className="h-4 w-4" />
                  </span>
                  <h3 className="text-[16px] font-semibold text-[#111827]">
                    {activeGuide.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B7280]">
                  {activeGuide.subtitle}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11.5px] font-medium text-[#525866]">
                {activeGuide.duration}
              </span>
            </div>

            {/* Liste chronologique des étapes concrètes */}
            <ol className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-[13px] before:w-[1.5px] before:bg-[#EAECEF]">
              {activeGuide.steps.map((step, index) => (
                <li key={step.title} className="relative flex gap-3.5">
                  <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[12px] font-semibold text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.05)] tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 rounded-xl border border-[#F0F1F4] bg-[#FAFAFA]/70 px-4 py-3">
                    <p className="text-[13.5px] font-semibold text-[#111827]">
                      {step.title}
                    </p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#4B5563]">
                      {step.detail}
                    </p>
                    {step.actionHint && (
                      <p className="mt-2 inline-flex items-center rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-[#374151] ring-1 ring-inset ring-[#E5E7EB]">
                        {step.actionHint}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Colonne droite : Exemple concret + Conseil pro + Légende statuts + CTA */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="space-y-4">
              {/* Carte Exemple concret */}
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
                  {activeGuide.exampleTitle}
                </p>
                <ul className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-[#374151]">
                  {activeGuide.exampleLines.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#111111]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Carte Conseil pro */}
              <div className="rounded-xl border border-[#FEF08A] bg-[#FEFCE8]/70 p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#854D0E]">
                  <Lightbulb className="h-4 w-4 shrink-0 text-[#CA8A04]" />
                  Conseil de pro
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#713F12]">
                  {activeGuide.proTip}
                </p>
              </div>

              {/* Légende visuelle des statuts sur l'onglet Acomptes & WhatsApp */}
              {activeGuide.key === "payments" && (
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
                    Signification de chaque statut
                  </p>
                  <div className="mt-3 space-y-2">
                    {STATUS_LEGEND.map((item) => (
                      <div
                        key={item.status}
                        className="flex items-center justify-between gap-3 text-[12px]"
                      >
                        <StatusBadge
                          status={item.status}
                          className="shrink-0 px-2.5 py-0.5 text-[11px]"
                        />
                        <span className="text-right text-[#525866]">
                          {item.note}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bouton d'action directe vers l'écran correspondant */}
            <Link
              href={activeGuide.ctaHref}
              onClick={() => setCtaTap((c) => c + 1)}
              className="relative inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-[13.5px] font-medium text-white shadow-[0_3px_10px_rgba(17,24,39,0.16)] transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98]"
            >
              {ctaTap > 0 && (
                <span
                  key={ctaTap}
                  aria-hidden="true"
                  style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                  className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
                />
              )}
              {activeGuide.ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </Card>

      {/* Grille basse : Questions fréquentes à gauche + Raccourcis & Contact à droite */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="overflow-hidden border-[#E5E7EB] bg-white shadow-none lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#EFEFF2] px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-[15px] font-semibold text-[#111827]">
                Questions fréquentes
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#717784]">
                {filteredFaq.length}{" "}
                {filteredFaq.length > 1 ? "réponses" : "réponse"} disponibles
                {globalQuery.trim() ? ` pour « ${globalQuery.trim()} »` : ""}.
              </p>
            </div>
          </div>

          {filteredFaq.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[14px] font-medium text-[#111827]">
                Aucune réponse trouvée pour « {globalQuery} »
              </p>
              <p className="mt-1 text-[12.5px] text-[#717784]">
                Essayez : client, facture, acompte, WhatsApp, PDF, devise, logo
                ou CSV.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F2F5]">
              {filteredFaq.map((item) => {
                const isOpen = openFaqId === item.id;
                const isHighlighted = highlightedId === item.id;
                return (
                  <div
                    key={item.id}
                    id={item.id}
                    className={cn(
                      "transition-colors duration-200",
                      isHighlighted && "bg-[#FEF9C3]/45"
                    )}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenFaqId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FAFAFB] sm:px-6 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="inline-flex rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10.5px] font-medium text-[#525866]">
                          {item.category}
                        </span>
                        <p className="mt-1.5 text-[13.5px] font-medium text-[#111827]">
                          {item.question}
                        </p>
                      </div>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-[#6B7280] transition-transform duration-200",
                          isOpen && "rotate-180 text-[#111827]"
                        )}
                      />
                    </button>

                    {isOpen && (
                      <div className="animate-soft-fade px-5 pb-4.5 text-[13px] leading-relaxed text-[#4B5563] sm:px-6">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-5 lg:col-span-4">
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none">
            <div className="flex items-center gap-2">
              <span className="flex h-7.5 w-7.5 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#374151]">
                <Keyboard className="h-4 w-4" />
              </span>
              <h2 className="text-[14.5px] font-semibold text-[#111827]">
                Raccourcis &amp; astuces
              </h2>
            </div>

            <ul className="mt-4 space-y-3">
              {SHORTCUTS.map((sc) => (
                <li
                  key={sc.label}
                  className="flex items-start justify-between gap-3 text-[12.5px]"
                >
                  <span className="text-[#4B5563]">{sc.label}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    {sc.keys.map((k) => (
                      <kbd
                        key={k}
                        className="rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#111827]"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none">
            <h2 className="text-[14.5px] font-semibold text-[#111827]">
              Besoin d&apos;assistance ?
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#6B7280]">
              Notre équipe accompagne les entrepreneurs de la zone FCFA 7j/7
              pour la mise en place de votre facturation.
            </p>

            <div className="mt-4 space-y-2">
              <a
                href="https://wa.me/221771234567?text=Bonjour%20l%27%C3%A9quipe%20IziFacture%2C%20j%27ai%20besoin%20d%27aide."
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9.5 w-full items-center justify-center gap-2 rounded-lg border border-[#16A34A]/25 bg-[#EEF9F2] px-3 text-[13px] font-medium text-[#15803D] transition-all hover:bg-[#E2F6EA] active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4" />
                Contacter sur WhatsApp
              </a>
              <a
                href="mailto:support@izifacture.sn?subject=Aide%20IziFacture"
                className="flex h-9.5 w-full items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111827] transition-all hover:bg-[#F9FAFB] active:scale-[0.98]"
              >
                <Mail className="h-4 w-4 text-[#4B5563]" />
                support@izifacture.sn
              </a>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
