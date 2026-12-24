import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Skeleton Loader complet de toute l'application (sidebar, barre supérieure et contenu).
 */
export function AppShellSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Skeleton Sidebar Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[238px] border-r border-[#EBECEF] bg-white lg:block">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#F0F1F4] px-5">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-4.5 w-24" />
        </div>
        <div className="space-y-7 px-3.5 py-5">
          <div className="space-y-2">
            <Skeleton className="ml-3 h-3 w-12" />
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3 px-3 py-2">
                <Skeleton className="h-4.5 w-4.5 rounded" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Skeleton className="ml-3 h-3 w-20" />
            {Array.from({ length: 2 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3 px-3 py-2">
                <Skeleton className="h-4.5 w-4.5 rounded" />
                <Skeleton className="h-4 w-28" />
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Skeleton Topbar + Contenu */}
      <div className="flex min-h-screen flex-col lg:pl-[238px]">
        <header className="flex h-16 items-center justify-between border-b border-[#EBECEF] bg-white px-4 sm:px-6 lg:justify-end lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-9 w-56 rounded-lg sm:w-64" />
        </header>

        <main className="mx-auto w-full max-w-[1260px] flex-1 px-4 py-7 sm:px-6 lg:px-8">
          <DashboardSkeleton />
        </main>
      </div>
    </div>
  );
}
