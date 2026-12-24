import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Skeleton Loader complet miroir du Dashboard :
 * salutation, 4 cartes KPI et tableau des 5 factures récentes (desktop & mobile).
 */
export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Chargement du tableau de bord"
      className="space-y-6"
    >
      {/* Salutation */}
      <Skeleton className="h-7 w-64 rounded-lg" />

      {/* 4 cartes de statistiques */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card
            key={index}
            className="border-[#E5E7EB] bg-white px-5 py-4.5 shadow-none"
          >
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-8 rounded-[8px]" />
            </div>
            <Skeleton className="mt-5 h-7 w-40 rounded-md" />
            <Skeleton className="mt-2.5 h-3.5 w-36" />
          </Card>
        ))}
      </div>

      {/* Carte Factures Récentes */}
      <Card className="overflow-hidden border-[#E5E7EB] bg-white shadow-none">
        <div className="flex flex-col gap-3 px-6 pt-6 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3.5 w-56" />
          </div>
          <Skeleton className="h-8.5 w-24 rounded-lg" />
        </div>

        {/* En-tête + lignes Desktop */}
        <div className="hidden md:block">
          <div className="grid grid-cols-12 items-center gap-4 border-b border-[#EFEFF2] px-6 py-3.5">
            <Skeleton className="col-span-4 h-3.5 w-16" />
            <Skeleton className="col-span-2 h-3.5 w-16" />
            <Skeleton className="col-span-2 h-3.5 w-12" />
            <Skeleton className="col-span-2 h-3.5 w-14" />
            <div className="col-span-2 flex justify-end">
              <Skeleton className="h-3.5 w-16" />
            </div>
          </div>

          <div className="divide-y divide-[#F1F2F5]">
            {Array.from({ length: 5 }).map((_, rowIndex) => (
              <div
                key={rowIndex}
                className="grid grid-cols-12 items-center gap-4 px-6 py-4"
              >
                <div className="col-span-4 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
                <div className="col-span-2">
                  <Skeleton className="h-4 w-28" />
                </div>
                <div className="col-span-2">
                  <Skeleton className="h-4 w-20" />
                </div>
                <div className="col-span-2">
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <div className="col-span-2 flex justify-end">
                  <Skeleton className="h-4 w-28" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cartes empilées Mobile */}
        <div className="divide-y divide-[#F1F2F5] border-t border-[#F1F2F5] md:hidden">
          {Array.from({ length: 5 }).map((_, rowIndex) => (
            <div key={rowIndex} className="space-y-3 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
