"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu, Plus } from "lucide-react";
import { SidebarContent } from "@/components/layout/sidebar";
import { GlobalSearchBar } from "@/components/layout/global-search";
import { SearchProvider } from "@/components/layout/search-context";
import { AuthSessionListener } from "@/components/auth/auth-session-listener";
import { ToastProvider } from "@/components/ui/toast";
import { AppStoreProvider } from "@/lib/mock-store";
import { BrandLogo } from "@/components/ui/logo";
import type { AuthUserSummary } from "@/lib/supabase/routes";
import type { WorkspaceData } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
  user: AuthUserSummary;
  initialData?: WorkspaceData | null;
}

function AppShellInner({ children, user }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuPressed, setMenuPressed] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Sidebar fixe sur Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[238px] border-r border-[#EBECEF] bg-white lg:block">
        <SidebarContent user={user} />
      </aside>

      {/* Drawer latéral fluide sur Mobile & Tablette */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navigation"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="animate-drawer-in fixed inset-y-0 left-0 z-10 w-[272px] max-w-[84vw] border-r border-[#EBECEF] bg-white shadow-2xl">
            <SidebarContent
              user={user}
              showCloseButton
              onClose={() => setMobileMenuOpen(false)}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Zone de contenu principale */}
      <div className="flex min-h-screen flex-col lg:pl-[238px]">
        {/* Barre supérieure responsive */}
        <header className="sticky top-0 z-20 border-b border-[#EBECEF] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
          <div className="flex flex-col gap-2.5 px-4 py-3 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:py-0 sm:px-6 lg:justify-end lg:px-8">
            {/* Bouton hamburger + logo visibles sur mobile & tablette */}
            <div className="flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onPointerDown={() => setMenuPressed(true)}
                  onPointerUp={() => setMenuPressed(false)}
                  onPointerCancel={() => setMenuPressed(false)}
                  onPointerLeave={() => setMenuPressed(false)}
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Ouvrir le menu de navigation"
                  aria-expanded={mobileMenuOpen}
                  className={cn(
                    "inline-flex h-9.5 w-9.5 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#374151] transition-all duration-150 hover:bg-[#F9FAFB] cursor-pointer",
                    menuPressed && "scale-90 border-[#111827]/30 bg-[#F3F4F6]"
                  )}
                >
                  <Menu className="h-4.5 w-4.5" />
                </button>
                <Link href="/dashboard">
                  <BrandLogo />
                </Link>
              </div>

              <Link
                href="/invoices/new"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3 text-[12.5px] font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.96]"
              >
                <Plus className="h-3.5 w-3.5" />
                Facture
              </Link>
            </div>

            {/* Recherche globale intelligente (Clients, Factures, Produits) */}
            <GlobalSearchBar />
          </div>
        </header>

        {/* Contenu de la page */}
        <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({ children, user, initialData }: AppShellProps) {
  return (
    <ToastProvider>
      <AppStoreProvider userFullName={user.fullName} initialData={initialData}>
        <SearchProvider>
          <AuthSessionListener />
          <AppShellInner user={user}>{children}</AppShellInner>
        </SearchProvider>
      </AppStoreProvider>
    </ToastProvider>
  );
}
