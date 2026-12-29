"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentType,
  type CSSProperties,
  type SVGProps,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, ChevronsUpDown, Loader2, LogOut, User, X } from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { BrandLogo } from "@/components/ui/logo";
import {
  NotionHelpIcon,
  NotionHomeIcon,
  NotionInvoicesIcon,
  NotionPackageIcon,
  NotionSettingsIcon,
  NotionUsersIcon,
  NotionWalletIcon,
} from "@/components/ui/notion-icons";
import { getCurrencySymbol } from "@/lib/currencies";
import { useMockStore } from "@/lib/mock-store";
import type { AuthUserSummary } from "@/lib/supabase/routes";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  countKey?: "invoices" | "products" | "credits";
}

const MENU_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: NotionHomeIcon },
  {
    label: "Factures",
    href: "/invoices",
    icon: NotionInvoicesIcon,
    countKey: "invoices",
  },
  { label: "Clients", href: "/clients", icon: NotionUsersIcon },
  {
    label: "Produits",
    href: "/products",
    icon: NotionPackageIcon,
    countKey: "products",
  },
  {
    label: "Crédits",
    href: "/credits",
    icon: NotionWalletIcon,
    countKey: "credits",
  },
];

const UTILITIES_NAV: NavItem[] = [
  { label: "Paramètres", href: "/settings", icon: NotionSettingsIcon },
  { label: "Aide et Support", href: "/help", icon: NotionHelpIcon },
];

interface SidebarContentProps {
  user?: AuthUserSummary;
  onNavigate?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
}

export function SidebarContent({
  user,
  onNavigate,
  showCloseButton = false,
  onClose,
}: SidebarContentProps) {
  const pathname = usePathname();
  const { invoices, savedProducts, company, credits, subscriptionUntil } =
    useMockStore();
  const [isSigningOut, startSignOutTransition] = useTransition();
  const displayName = user?.fullName || "Koto Thierno";
  const displayEmail = user?.email || "koto@izifacture.sn";
  const displayInitials = user?.initials || "KT";
  const [tapState, setTapState] = useState<{ href: string; count: number }>({
    href: "",
    count: 0,
  });
  const [pressedHref, setPressedHref] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountTapCount, setAccountTapCount] = useState(0);
  const [accountPressed, setAccountPressed] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountMenuOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard" || pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleNavClick = (href: string) => {
    setTapState((prev) => ({ href, count: prev.count + 1 }));
    onNavigate?.();
  };

  const navCounts = {
    invoices: invoices.length,
    products: savedProducts.length,
    credits: subscriptionUntil ? "Illimité" : credits,
  };

  const renderNavList = (items: NavItem[]) => (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        const isPopping = tapState.href === item.href && tapState.count > 0;
        const isPressed = pressedHref === item.href;

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onPointerDown={() => setPressedHref(item.href)}
              onPointerUp={() => setPressedHref(null)}
              onPointerCancel={() => setPressedHref(null)}
              onPointerLeave={() => setPressedHref(null)}
              onClick={() => handleNavClick(item.href)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center justify-between rounded-lg px-2.5 py-2 text-[13.5px] transition-all duration-150",
                active
                  ? "bg-[#F3F4F6] font-medium text-[#111827] ring-1 ring-inset ring-black/[0.06] shadow-[0_1px_2px_rgba(17,24,39,0.04)]"
                  : "font-normal text-[#525866] hover:bg-[#F7F8FA] hover:text-[#111827]",
                isPressed && "scale-[0.97] bg-[#EFEFF2]"
              )}
            >
              {isPopping && (
                <span
                  key={tapState.count}
                  aria-hidden="true"
                  style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                  className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
                />
              )}

              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-[#111111]"
                />
              )}

              <span className="flex items-center gap-2.5">
                <span
                  key={isPopping ? `nav-icon-${tapState.count}` : "nav-icon-idle"}
                  className={cn(
                    "flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md transition-all duration-150 group-hover:scale-105",
                    active
                      ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.06)] ring-1 ring-black/[0.05]"
                      : "text-[#6B7280] group-hover:bg-white/80 group-hover:text-[#111827]",
                    isPressed && "scale-90",
                    isPopping && "animate-icon-tap"
                  )}
                >
                  <Icon className="h-[16px] w-[16px]" />
                </span>
                {item.label}
              </span>

              {item.countKey && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums transition-colors",
                    active
                      ? "bg-white text-[#111827] ring-1 ring-black/[0.06]"
                      : "bg-[#F3F4F6] text-[#6B7280] group-hover:bg-white"
                  )}
                >
                  {navCounts[item.countKey]}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex h-full flex-col bg-white">
      {/* En-tête de la marque */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#F0F1F4] px-4.5">
        <Link href="/dashboard" onClick={onNavigate} className="rounded-lg">
          <BrandLogo />
        </Link>
        {showCloseButton && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition-all duration-150 hover:bg-[#F3F4F6] hover:text-[#111827] active:scale-90 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      {/* Navigation minimaliste style Notion */}
      <nav
        aria-label="Navigation principale"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        <div>
          <p className="mb-2 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
            Menu
          </p>
          {renderNavList(MENU_NAV)}
        </div>

        <div className="border-t border-[#F3F4F6] pt-5">
          <p className="mb-2 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#9CA3AF]">
            Utilitaires
          </p>
          {renderNavList(UTILITIES_NAV)}
        </div>
      </nav>

      {/* Pied de sidebar professionnel : sélecteur de compte façon Linear / Notion */}
      <div ref={accountMenuRef} className="relative border-t border-[#F0F1F4] p-2.5">
        {accountMenuOpen && (
          <div
            role="menu"
            aria-label="Options du compte"
            className="animate-soft-fade absolute bottom-[calc(100%+6px)] left-2.5 right-2.5 z-40 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_10px_30px_rgba(17,24,39,0.10)]"
          >
            <div className="border-b border-[#F3F4F6] px-2.5 py-2">
              <p className="truncate text-[12px] font-semibold text-[#111827]">
                {company.name}
              </p>
              <p className="truncate text-[11px] text-[#717784]">
                {company.city} · Devise {company.currency} (
                {getCurrencySymbol(company.currency)})
              </p>
            </div>

            <div className="py-1">
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-[#374151] transition-colors hover:bg-[#F4F5F7] hover:text-[#111827]"
              >
                <User className="h-3.5 w-3.5 text-[#6B7280]" />
                Mon profil
              </Link>
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-[#374151] transition-colors hover:bg-[#F4F5F7] hover:text-[#111827]"
              >
                <Building2 className="h-3.5 w-3.5 text-[#6B7280]" />
                Entreprise &amp; NINEA
              </Link>
            </div>

            <div className="border-t border-[#F3F4F6] pt-1">
              <button
                type="button"
                role="menuitem"
                disabled={isSigningOut}
                onClick={() => {
                  setAccountMenuOpen(false);
                  startSignOutTransition(() => {
                    void signOutAction();
                  });
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer"
              >
                {isSigningOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                {isSigningOut ? "Déconnexion…" : "Déconnexion"}
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          aria-expanded={accountMenuOpen}
          aria-haspopup="menu"
          onPointerDown={() => setAccountPressed(true)}
          onPointerUp={() => setAccountPressed(false)}
          onPointerCancel={() => setAccountPressed(false)}
          onPointerLeave={() => setAccountPressed(false)}
          onClick={() => {
            setAccountTapCount((c) => c + 1);
            setAccountMenuOpen((open) => !open);
          }}
          className={cn(
            "group relative flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-all duration-150 cursor-pointer",
            accountMenuOpen
              ? "bg-[#F3F4F6] ring-1 ring-inset ring-black/[0.06]"
              : "hover:bg-[#F7F8FA]",
            accountPressed && "scale-[0.975] bg-[#EFEFF2]"
          )}
        >
          {accountTapCount > 0 && (
            <span
              key={accountTapCount}
              aria-hidden="true"
              style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
              className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
            />
          )}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[11.5px] font-semibold tracking-tight text-white shadow-[0_1px_2px_rgba(0,0,0,0.16)] transition-transform duration-150 group-hover:scale-105">
            {displayInitials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-tight text-[#111827]">
              {displayName}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] leading-tight text-[#717784]">
              {displayEmail}
            </p>
          </div>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF] transition-colors group-hover:text-[#4B5563]" />
        </button>
      </div>
    </div>
  );
}
