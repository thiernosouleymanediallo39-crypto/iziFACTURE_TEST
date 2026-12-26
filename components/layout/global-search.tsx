"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { useGlobalSearch } from "@/components/layout/search-context";
import {
  NotionHelpIcon,
  NotionInvoicesIcon,
  NotionPackageIcon,
  NotionSearchIcon,
  NotionSettingsIcon,
  NotionUsersIcon,
} from "@/components/ui/notion-icons";
import { StatusBadge } from "@/components/invoices/status-badge";
import { useMockStore } from "@/lib/mock-store";
import { formatMoney } from "@/lib/money";
import {
  normalizeSearchText,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";
import {
  HELP_FAQ_ITEMS,
  HELP_GUIDES,
  HELP_JUMP_EVENT,
  type HelpGuideKey,
  type HelpJumpDetail,
} from "@/lib/help-faq";
import {
  SETTINGS_JUMP_EVENT,
  SETTINGS_SEARCH_INDEX,
  SETTINGS_TAB_META,
  type SettingsJumpDetail,
  type SettingsTabKey,
} from "@/lib/settings-search-index";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import { cn } from "@/lib/utils";

export const PRODUCT_JUMP_EVENT = "izifacture:product-jump";

export interface ProductJumpDetail {
  productId: string;
}

type SearchScope =
  | "settings"
  | "help"
  | "products"
  | "clients"
  | "invoices"
  | "dashboard";

function getSearchScope(pathname: string): SearchScope {
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/help")) return "help";
  if (pathname.startsWith("/products")) return "products";
  if (pathname.startsWith("/clients")) return "clients";
  if (pathname.startsWith("/invoices")) return "invoices";
  return "dashboard";
}

const SCOPE_COPY: Record<
  SearchScope,
  { placeholder: string; ariaLabel: string; emptyHint: string }
> = {
  settings: {
    placeholder: "Rechercher un paramètre (TVA, Logo, Wave...)",
    ariaLabel: "Rechercher un paramètre",
    emptyHint:
      "Essayez : Logo, NINEA, RCCM, Wave, Orange Money, Devise ou TVA.",
  },
  help: {
    placeholder: "Rechercher dans l'aide...",
    ariaLabel: "Rechercher dans l'aide et les questions fréquentes",
    emptyHint:
      "Essayez : acompte, WhatsApp, PDF, devise, logo, remise ou CSV.",
  },
  products: {
    placeholder: "Rechercher un produit...",
    ariaLabel: "Rechercher un produit du catalogue",
    emptyHint:
      "Essayez le nom d'un produit mémorisé (ex. riz, sucre, sac...) ou une unité.",
  },
  clients: {
    placeholder: "Rechercher un client...",
    ariaLabel: "Rechercher un client",
    emptyHint:
      "Essayez l'initiale d'un client, son email, son téléphone ou son adresse.",
  },
  invoices: {
    placeholder: "Rechercher une facture...",
    ariaLabel: "Rechercher une facture",
    emptyHint:
      "Essayez le nom d'un client ou un numéro de facture (ex. FAC-2026-0014).",
  },
  dashboard: {
    placeholder: "Rechercher une facture, un client...",
    ariaLabel: "Rechercher une facture, un client ou un produit",
    emptyHint:
      "Essayez l'initiale d'un client, un numéro de facture ou un produit.",
  },
};

type SearchResultItem =
  | {
      kind: "setting";
      id: string;
      tab: SettingsTabKey;
      tabLabel: string;
      targetId: string;
      title: string;
      subtitle: string;
    }
  | {
      kind: "help";
      id: string;
      guideKey?: HelpGuideKey;
      category: string;
      title: string;
      subtitle: string;
    }
  | {
      kind: "client";
      id: string;
      href: string;
      title: string;
      subtitle: string;
      meta: string;
    }
  | {
      kind: "invoice";
      id: string;
      href: string;
      title: string;
      subtitle: string;
      status: InvoiceDisplayStatus;
      amount: number;
    }
  | {
      kind: "product";
      id: string;
      href: string;
      title: string;
      subtitle: string;
      price: number;
    };

function renderHighlight(text: string, rawQuery: string) {
  const q = rawQuery.trim();
  if (!q) return text;
  const normText = normalizeSearchText(text);
  const normQuery = normalizeSearchText(q);
  const idx = normText.indexOf(normQuery);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-[#FEF3C7] px-0.5 font-semibold text-[#111827]">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function GlobalSearchBar() {
  const router = useRouter();
  const pathname = usePathname();
  const scope = getSearchScope(pathname);
  const { query, setQuery, settingsTab } = useGlobalSearch();
  const activeSettingsMeta = SETTINGS_TAB_META[settingsTab];
  const scopeCopy =
    scope === "settings" ? activeSettingsMeta : SCOPE_COPY[scope];
  const { clients, invoices, savedProducts, company } = useMockStore();
  const currency = company.currency;

  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [tapCount, setTapCount] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Raccourci clavier Ctrl+K / ⌘K
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setTapCount((c) => c + 1);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  // Ferme le panneau au clic à l'extérieur
  useEffect(() => {
    if (!focused) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [focused]);

  // Comptage factures par client
  const invoiceCountByClient = useMemo(() => {
    const map: Record<string, number> = {};
    for (const inv of invoices) {
      map[inv.clientId] = (map[inv.clientId] ?? 0) + 1;
    }
    return map;
  }, [invoices]);

  // Construction des résultats groupés selon la fenêtre active (et l'onglet actif sur Paramètres)
  const {
    activeSettingResults,
    otherSettingResults,
    helpResults,
    clientResults,
    invoiceResults,
    productResults,
    flatResults,
  } = useMemo(() => {
    const q = normalizeSearchText(query);

    // 1. Fenêtre Paramètres : en phase avec l'onglet actif (Entreprise, Wave / OM, TVA & Facture)
    if (scope === "settings") {
      if (!q) {
        const currentTabItems = SETTINGS_SEARCH_INDEX.filter(
          (entry) => entry.tab === settingsTab
        ).map<SearchResultItem>((entry) => ({
          kind: "setting",
          id: entry.id,
          tab: entry.tab,
          tabLabel: entry.tabLabel,
          targetId: entry.targetId,
          title: entry.title,
          subtitle: entry.description,
        }));

        return {
          activeSettingResults: currentTabItems,
          otherSettingResults: [] as SearchResultItem[],
          helpResults: [] as SearchResultItem[],
          clientResults: [] as SearchResultItem[],
          invoiceResults: [] as SearchResultItem[],
          productResults: [] as SearchResultItem[],
          flatResults: currentTabItems,
        };
      }

      const scored = SETTINGS_SEARCH_INDEX.map((entry) => ({
        entry,
        score: Math.max(
          scorePrimaryField(entry.title, q),
          scorePrimaryField(entry.tabLabel, q) * 0.9,
          scoreSecondaryField(entry.description, q),
          scoreSecondaryField(entry.keywords, q)
        ),
      }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);

      const toSettingItem = ({
        entry,
      }: {
        entry: (typeof SETTINGS_SEARCH_INDEX)[number];
      }): SearchResultItem => ({
        kind: "setting",
        id: entry.id,
        tab: entry.tab,
        tabLabel: entry.tabLabel,
        targetId: entry.targetId,
        title: entry.title,
        subtitle: entry.description,
      });

      const inActiveTab = scored
        .filter(({ entry }) => entry.tab === settingsTab)
        .map(toSettingItem);
      const inOtherTabs = scored
        .filter(({ entry }) => entry.tab !== settingsTab)
        .map(toSettingItem);

      return {
        activeSettingResults: inActiveTab,
        otherSettingResults: inOtherTabs,
        helpResults: [] as SearchResultItem[],
        clientResults: [] as SearchResultItem[],
        invoiceResults: [] as SearchResultItem[],
        productResults: [] as SearchResultItem[],
        flatResults: [...inActiveTab, ...inOtherTabs],
      };
    }

    // 1b. Fenêtre Aide et Support : recherche dans les guides étape par étape et la FAQ
    if (scope === "help") {
      const matchedGuides = q
        ? HELP_GUIDES.map((g) => ({
            g,
            score: Math.max(
              scorePrimaryField(g.tabLabel, q),
              scorePrimaryField(g.title, q),
              scoreSecondaryField(g.subtitle, q),
              scoreSecondaryField(g.keywords, q)
            ),
          }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .map<SearchResultItem>(({ g }) => ({
              kind: "help",
              id: `guide-${g.key}`,
              guideKey: g.key,
              category: `Guide · ${g.duration}`,
              title: g.title,
              subtitle: g.subtitle,
            }))
        : HELP_GUIDES.map<SearchResultItem>((g) => ({
            kind: "help",
            id: `guide-${g.key}`,
            guideKey: g.key,
            category: `Guide · ${g.duration}`,
            title: g.title,
            subtitle: g.subtitle,
          }));

      const matchedFaq = q
        ? HELP_FAQ_ITEMS.map((item) => ({
            item,
            score: Math.max(
              scorePrimaryField(item.question, q),
              scoreSecondaryField(item.category, q),
              scoreSecondaryField(item.answer, q),
              scoreSecondaryField(item.keywords, q)
            ),
          }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 5)
            .map<SearchResultItem>(({ item }) => ({
              kind: "help",
              id: item.id,
              category: item.category,
              title: item.question,
              subtitle: item.answer,
            }))
        : HELP_FAQ_ITEMS.slice(0, 3).map<SearchResultItem>((item) => ({
            kind: "help",
            id: item.id,
            category: item.category,
            title: item.question,
            subtitle: item.answer,
          }));

      const combinedHelp = [...matchedGuides, ...matchedFaq];

      return {
        activeSettingResults: [] as SearchResultItem[],
        otherSettingResults: [] as SearchResultItem[],
        helpResults: combinedHelp,
        clientResults: [] as SearchResultItem[],
        invoiceResults: [] as SearchResultItem[],
        productResults: [] as SearchResultItem[],
        flatResults: combinedHelp,
      };
    }

    // 2. Fenêtre Produits : recherche exclusivement dans le catalogue de produits
    if (scope === "products") {
      const sortedProducts = [...savedProducts].sort(
        (a, b) => b.lastUsedAt - a.lastUsedAt
      );
      const matchedProducts = q
        ? sortedProducts
            .map((p) => ({
              p,
              score: Math.max(
                scorePrimaryField(p.description, q),
                scoreSecondaryField(p.unit ?? "", q)
              ),
            }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 8)
            .map<SearchResultItem>(({ p }) => ({
              kind: "product",
              id: p.id,
              href: "/products",
              title: p.description,
              subtitle: `${p.unit || "Unité"} · utilisé ${p.usageCount}×`,
              price: p.lastUnitPrice,
            }))
        : sortedProducts.slice(0, 6).map<SearchResultItem>((p) => ({
            kind: "product",
            id: p.id,
            href: "/products",
            title: p.description,
            subtitle: `${p.unit || "Unité"} · utilisé ${p.usageCount}×`,
            price: p.lastUnitPrice,
          }));

      return {
        activeSettingResults: [] as SearchResultItem[],
        otherSettingResults: [] as SearchResultItem[],
        helpResults: [] as SearchResultItem[],
        clientResults: [] as SearchResultItem[],
        invoiceResults: [] as SearchResultItem[],
        productResults: matchedProducts,
        flatResults: matchedProducts,
      };
    }

    // 3. Fenêtre Clients : recherche exclusivement dans les clients
    if (scope === "clients") {
      const matchedClients = q
        ? clients
            .map((c) => ({
              c,
              score: Math.max(
                scorePrimaryField(c.name, q),
                scoreSecondaryField(c.contactName ?? "", q),
                scoreSecondaryField(c.email, q),
                scoreSecondaryField(c.phone, q),
                scoreSecondaryField(c.address, q)
              ),
            }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 8)
            .map<SearchResultItem>(({ c }) => {
              const count = invoiceCountByClient[c.id] ?? 0;
              return {
                kind: "client",
                id: c.id,
                href: `/clients/${c.id}`,
                title: c.name,
                subtitle: c.email || c.phone || c.address || "Client",
                meta: `${count} ${count > 1 ? "factures" : "facture"}`,
              };
            })
        : clients.slice(0, 6).map<SearchResultItem>((c) => {
            const count = invoiceCountByClient[c.id] ?? 0;
            return {
              kind: "client",
              id: c.id,
              href: `/clients/${c.id}`,
              title: c.name,
              subtitle: c.email || c.phone || "Fiche client",
              meta: `${count} ${count > 1 ? "factures" : "facture"}`,
            };
          });

      return {
        activeSettingResults: [] as SearchResultItem[],
        otherSettingResults: [] as SearchResultItem[],
        helpResults: [] as SearchResultItem[],
        clientResults: matchedClients,
        invoiceResults: [] as SearchResultItem[],
        productResults: [] as SearchResultItem[],
        flatResults: matchedClients,
      };
    }

    // 4. Fenêtre Factures : recherche exclusivement dans les factures
    if (scope === "invoices") {
      const matchedInvoices = q
        ? invoices
            .map((inv) => ({
              inv,
              score: Math.max(
                scorePrimaryField(inv.clientName, q),
                scoreSecondaryField(inv.number, q),
                scoreSecondaryField(inv.clientEmail, q)
              ),
            }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 8)
            .map<SearchResultItem>(({ inv }) => ({
              kind: "invoice",
              id: inv.id,
              href: `/invoices/${inv.id}`,
              title: inv.number,
              subtitle: inv.clientName,
              status: inv.status,
              amount: inv.total,
            }))
        : invoices.slice(0, 6).map<SearchResultItem>((inv) => ({
            kind: "invoice",
            id: inv.id,
            href: `/invoices/${inv.id}`,
            title: inv.number,
            subtitle: inv.clientName,
            status: inv.status,
            amount: inv.total,
          }));

      return {
        activeSettingResults: [] as SearchResultItem[],
        otherSettingResults: [] as SearchResultItem[],
        helpResults: [] as SearchResultItem[],
        clientResults: [] as SearchResultItem[],
        invoiceResults: matchedInvoices,
        productResults: [] as SearchResultItem[],
        flatResults: matchedInvoices,
      };
    }

    // 5. Dashboard (vue globale) : clients, factures et produits
    if (!q) {
      const topClients: SearchResultItem[] = clients.slice(0, 4).map((c) => {
        const count = invoiceCountByClient[c.id] ?? 0;
        return {
          kind: "client",
          id: c.id,
          href: `/clients/${c.id}`,
          title: c.name,
          subtitle: c.email || c.phone || "Fiche client",
          meta: `${count} ${count > 1 ? "factures" : "facture"}`,
        };
      });
      const topInvoices: SearchResultItem[] = invoices
        .slice(0, 3)
        .map((inv) => ({
          kind: "invoice",
          id: inv.id,
          href: `/invoices/${inv.id}`,
          title: inv.number,
          subtitle: inv.clientName,
          status: inv.status,
          amount: inv.total,
        }));
      return {
        activeSettingResults: [] as SearchResultItem[],
        otherSettingResults: [] as SearchResultItem[],
        helpResults: [] as SearchResultItem[],
        clientResults: topClients,
        invoiceResults: topInvoices,
        productResults: [] as SearchResultItem[],
        flatResults: [...topClients, ...topInvoices],
      };
    }

    const matchedClients = clients
      .map((c) => ({
        c,
        score: Math.max(
          scorePrimaryField(c.name, q),
          scoreSecondaryField(c.contactName ?? "", q),
          scoreSecondaryField(c.email, q),
          scoreSecondaryField(c.phone, q)
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map<SearchResultItem>(({ c }) => {
        const count = invoiceCountByClient[c.id] ?? 0;
        return {
          kind: "client",
          id: c.id,
          href: `/clients/${c.id}`,
          title: c.name,
          subtitle: c.email || c.phone || c.address || "Client",
          meta: `${count} ${count > 1 ? "factures" : "facture"}`,
        };
      });

    const matchedInvoices = invoices
      .map((inv) => ({
        inv,
        score: Math.max(
          scorePrimaryField(inv.clientName, q),
          scoreSecondaryField(inv.number, q),
          scoreSecondaryField(inv.clientEmail, q)
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map<SearchResultItem>(({ inv }) => ({
        kind: "invoice",
        id: inv.id,
        href: `/invoices/${inv.id}`,
        title: inv.number,
        subtitle: inv.clientName,
        status: inv.status,
        amount: inv.total,
      }));

    const matchedProducts = savedProducts
      .map((p) => ({
        p,
        score: scorePrimaryField(p.description, q),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map<SearchResultItem>(({ p }) => ({
        kind: "product",
        id: p.id,
        href: "/products",
        title: p.description,
        subtitle: p.unit || "Unité",
        price: p.lastUnitPrice,
      }));

    return {
      activeSettingResults: [] as SearchResultItem[],
      otherSettingResults: [] as SearchResultItem[],
      helpResults: [] as SearchResultItem[],
      clientResults: matchedClients,
      invoiceResults: matchedInvoices,
      productResults: matchedProducts,
      flatResults: [
        ...matchedClients,
        ...matchedInvoices,
        ...matchedProducts,
      ],
    };
  }, [
    scope,
    settingsTab,
    query,
    clients,
    invoices,
    savedProducts,
    invoiceCountByClient,
  ]);

  const clampedIndex =
    flatResults.length > 0 ? Math.min(activeIndex, flatResults.length - 1) : 0;

  const openResult = (item: SearchResultItem) => {
    setFocused(false);
    setQuery("");
    inputRef.current?.blur();

    if (item.kind === "setting") {
      const detail: SettingsJumpDetail = {
        tab: item.tab,
        targetId: item.targetId,
      };
      window.dispatchEvent(
        new CustomEvent<SettingsJumpDetail>(SETTINGS_JUMP_EVENT, { detail })
      );
      return;
    }

    if (item.kind === "help") {
      const detail: HelpJumpDetail = item.guideKey
        ? { guideKey: item.guideKey }
        : { faqId: item.id };
      window.dispatchEvent(
        new CustomEvent<HelpJumpDetail>(HELP_JUMP_EVENT, { detail })
      );
      return;
    }

    if (item.kind === "product" && scope === "products") {
      const detail: ProductJumpDetail = { productId: item.id };
      window.dispatchEvent(
        new CustomEvent<ProductJumpDetail>(PRODUCT_JUMP_EVENT, { detail })
      );
      return;
    }

    router.push(item.href);
  };

  const triggerFeedback = () => {
    setTapCount((c) => c + 1);
  };

  const otherSettingsOffset = activeSettingResults.length;
  const invoiceIndexOffset = clientResults.length;
  const productIndexOffset = clientResults.length + invoiceResults.length;

  return (
    <div ref={containerRef} className="relative w-full sm:w-auto">
      <div
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        onClick={() => {
          triggerFeedback();
          inputRef.current?.focus();
        }}
        className={cn(
          "group relative flex w-full items-center rounded-xl transition-all duration-200 ease-out",
          focused
            ? "sm:w-[360px] ring-2 ring-[#111827]/12 shadow-[0_3px_12px_rgba(17,24,39,0.07)]"
            : "sm:w-[272px]",
          pressed && "scale-[0.985]"
        )}
      >
        {tapCount > 0 && (
          <span
            key={tapCount}
            aria-hidden="true"
            style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
            className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
          />
        )}

        {/* Badge loupe Notion qui s'agrandit au clic */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Activer la recherche"
          onClick={(e) => {
            e.stopPropagation();
            triggerFeedback();
            inputRef.current?.focus();
          }}
          className={cn(
            "absolute left-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-200 cursor-pointer",
            focused
              ? "bg-[#111111] text-white shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
              : "bg-[#EFEFF2] text-[#6B7280] group-hover:bg-[#E5E7EB] group-hover:text-[#111827]"
          )}
        >
          <span
            key={tapCount > 0 ? `loupe-${tapCount}` : "loupe-idle"}
            className={cn(
              "inline-flex items-center justify-center transition-transform duration-200 ease-out",
              focused ? "scale-[1.24]" : "scale-100 group-hover:scale-105",
              focused && tapCount > 0 && "animate-loupe-zoom"
            )}
          >
            <NotionSearchIcon className="h-[14.5px] w-[14.5px]" />
          </span>
        </button>

        <input
          ref={inputRef}
          type="text"
          autoComplete="off"
          enterKeyHint="search"
          value={query}
          onFocus={() => {
            setFocused(true);
            setActiveIndex(0);
            triggerFeedback();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setFocused(true);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              if (flatResults.length === 0) return;
              e.preventDefault();
              setActiveIndex((i) => (i + 1) % flatResults.length);
            } else if (e.key === "ArrowUp") {
              if (flatResults.length === 0) return;
              e.preventDefault();
              setActiveIndex((i) =>
                i <= 0 ? flatResults.length - 1 : i - 1
              );
            } else if (e.key === "Enter") {
              const target = flatResults[clampedIndex];
              if (target) {
                e.preventDefault();
                openResult(target);
              }
            } else if (e.key === "Escape") {
              setFocused(false);
              inputRef.current?.blur();
            }
          }}
          placeholder={scopeCopy.placeholder}
          aria-label={scopeCopy.ariaLabel}
          className={cn(
            "h-10 w-full rounded-xl border pl-10.5 pr-12 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-all duration-200 focus:outline-none sm:h-9.5 sm:text-[13px]",
            focused
              ? "border-[#111827]/30 bg-white"
              : "border-[#E5E7EB] bg-[#F8F9FA] hover:border-[#D1D5DB] hover:bg-white"
          )}
        />

        {query ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuery("");
              setActiveIndex(0);
              triggerFeedback();
              inputRef.current?.focus();
            }}
            aria-label="Effacer la recherche"
            className="absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] transition-all duration-150 hover:bg-[#E5E7EB] hover:text-[#111827] active:scale-85 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd
            className={cn(
              "pointer-events-none absolute right-2.5 hidden rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors sm:inline-block",
              focused
                ? "border-[#E5E7EB] bg-[#F9FAFB] text-[#525866]"
                : "border-[#E5E7EB] bg-white text-[#9CA3AF]"
            )}
          >
            ⌘K
          </kbd>
        )}
      </div>

      {/* Panneau de résultats intelligents (Clients, Factures, Produits) */}
      {focused && (
        <div
          role="listbox"
          aria-label="Résultats de recherche"
          className="animate-soft-fade absolute right-0 left-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_18px_44px_rgba(17,24,39,0.14)] sm:left-auto sm:w-[400px]"
        >
          {flatResults.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-[13.5px] font-medium text-[#111827]">
                Aucun résultat pour « {query} »
              </p>
              <p className="mt-1 text-[12px] text-[#717784]">
                {scopeCopy.emptyHint}
              </p>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto overscroll-contain py-1.5">
              {/* Section Paramètres — Onglet actif (Entreprise, Wave / OM ou TVA & Facture) */}
              {activeSettingResults.length > 0 && (
                <div className="pb-1">
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
                    {query.trim()
                      ? `Dans ${activeSettingsMeta.label}`
                      : `Paramètres · ${activeSettingsMeta.label}`}
                  </p>
                  {activeSettingResults.map((item, i) => {
                    if (item.kind !== "setting") return null;
                    const active = i === clampedIndex;
                    return (
                      <button
                        key={`sa-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(i)}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          openResult(item);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer",
                          active ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAECEF] bg-white text-[#374151]">
                            <NotionSettingsIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827]">
                              {renderHighlight(item.title, query)}
                            </p>
                            <p className="truncate text-[11.5px] text-[#717784]">
                              {renderHighlight(item.subtitle, query)}
                            </p>
                          </div>
                        </div>

                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section Paramètres — Autres onglets (si la saisie correspond à un autre onglet) */}
              {otherSettingResults.length > 0 && (
                <div
                  className={cn(
                    "pt-1 pb-1",
                    activeSettingResults.length > 0 &&
                      "border-t border-[#F3F4F6]"
                  )}
                >
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
                    Autres onglets Paramètres
                  </p>
                  {otherSettingResults.map((item, i) => {
                    if (item.kind !== "setting") return null;
                    const idx = otherSettingsOffset + i;
                    const active = idx === clampedIndex;
                    return (
                      <button
                        key={`so-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          openResult(item);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer",
                          active ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAECEF] bg-white text-[#374151]">
                            <NotionSettingsIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827]">
                              {renderHighlight(item.title, query)}
                            </p>
                            <p className="truncate text-[11.5px] text-[#717784]">
                              {renderHighlight(item.subtitle, query)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#525866] ring-1 ring-inset ring-black/[0.06]">
                            {item.tabLabel}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section Aide & Support */}
              {helpResults.length > 0 && (
                <div className="pb-1">
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
                    {query.trim() ? "Réponses trouvées" : "Questions fréquentes"}
                  </p>
                  {helpResults.map((item, i) => {
                    if (item.kind !== "help") return null;
                    const active = i === clampedIndex;
                    return (
                      <button
                        key={`h-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(i)}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          openResult(item);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer",
                          active ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAECEF] bg-white text-[#374151]">
                            <NotionHelpIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827]">
                              {renderHighlight(item.title, query)}
                            </p>
                            <p className="truncate text-[11.5px] text-[#717784]">
                              {item.category}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section Clients */}
              {clientResults.length > 0 && (
                <div className="pb-1">
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
                    {query.trim() ? "Clients" : "Clients récents"}
                  </p>
                  {clientResults.map((item, i) => {
                    if (item.kind !== "client") return null;
                    const idx = i;
                    const active = idx === clampedIndex;
                    return (
                      <button
                        key={`c-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          openResult(item);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer",
                          active ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAECEF] bg-white text-[#374151]">
                            <NotionUsersIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827]">
                              {renderHighlight(item.title, query)}
                            </p>
                            <p className="truncate text-[11.5px] text-[#717784]">
                              {renderHighlight(item.subtitle, query)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#525866] ring-1 ring-inset ring-black/[0.06] tabular-nums">
                            {item.meta}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section Factures */}
              {invoiceResults.length > 0 && (
                <div
                  className={cn(
                    "pt-1 pb-1",
                    clientResults.length > 0 && "border-t border-[#F3F4F6]"
                  )}
                >
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
                    {query.trim() ? "Factures" : "Dernières factures"}
                  </p>
                  {invoiceResults.map((item, i) => {
                    if (item.kind !== "invoice") return null;
                    const idx = invoiceIndexOffset + i;
                    const active = idx === clampedIndex;
                    return (
                      <button
                        key={`i-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          openResult(item);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer",
                          active ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAECEF] bg-white text-[#374151]">
                            <NotionInvoicesIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827] tabular-nums">
                              {renderHighlight(item.title, query)}
                            </p>
                            <p className="truncate text-[11.5px] text-[#717784]">
                              {renderHighlight(item.subtitle, query)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[12px] font-semibold text-[#111827] tabular-nums">
                            {formatMoney(item.amount, currency)}
                          </span>
                          <StatusBadge
                            status={item.status}
                            className="px-2 py-0.5 text-[10.5px]"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Section Produits */}
              {productResults.length > 0 && (
                <div
                  className={cn(
                    "pt-1",
                    (clientResults.length > 0 || invoiceResults.length > 0) &&
                      "border-t border-[#F3F4F6]"
                  )}
                >
                  <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
                    {query.trim()
                      ? "Produits mémorisés"
                      : "Produits récents"}
                  </p>
                  {productResults.map((item, i) => {
                    if (item.kind !== "product") return null;
                    const idx = productIndexOffset + i;
                    const active = idx === clampedIndex;
                    return (
                      <button
                        key={`p-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          openResult(item);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors cursor-pointer",
                          active ? "bg-[#F3F4F6]" : "hover:bg-[#F9FAFB]"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#EAECEF] bg-white text-[#374151]">
                            <NotionPackageIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827]">
                              {renderHighlight(item.title, query)}
                            </p>
                            <p className="truncate text-[11.5px] text-[#717784]">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 text-[12px] font-semibold text-[#111827] tabular-nums">
                          {formatMoney(item.price, currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Pied d'aide clavier */}
          <div className="hidden items-center justify-between border-t border-[#F1F2F5] bg-[#FAFAFA] px-3 py-1.5 text-[11px] text-[#717784] sm:flex">
            <span>↑↓ naviguer · Entrée ouvrir</span>
            <span>Échap fermer</span>
          </div>
        </div>
      )}
    </div>
  );
}
