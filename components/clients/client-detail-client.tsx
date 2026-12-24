"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  Plus,
  User,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/invoices/status-badge";
import { useMockStore } from "@/lib/mock-store";
import { formatDateDMY } from "@/lib/dates";
import { formatMoney } from "@/lib/money";

interface ClientDetailClientProps {
  clientId: string;
}

export function ClientDetailClient({ clientId }: ClientDetailClientProps) {
  const router = useRouter();
  const { hydrated, clients, invoices, company } = useMockStore();
  const currency = company.currency;

  const client = useMemo(
    () => clients.find((c) => c.id === clientId),
    [clients, clientId]
  );

  const clientInvoices = useMemo(
    () => invoices.filter((inv) => inv.clientId === clientId),
    [invoices, clientId]
  );

  const summary = useMemo(() => {
    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalRemaining = 0;

    for (const inv of clientInvoices) {
      if (inv.status === "draft" || inv.status === "cancelled") continue;
      totalInvoiced += inv.total;
      const paid =
        inv.status === "paid_delivered" || inv.status === "paid_not_delivered"
          ? inv.amountPaid > 0
            ? inv.amountPaid
            : inv.total
          : inv.amountPaid;
      totalPaid += paid;
      totalRemaining +=
        inv.status === "paid_delivered" || inv.status === "paid_not_delivered"
          ? 0
          : inv.remainingAmount;
    }

    return { totalInvoiced, totalPaid, totalRemaining };
  }, [clientInvoices]);

  if (!hydrated) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-52 rounded-lg" />
        <Card className="border-[#E5E7EB] bg-white p-6 shadow-none">
          <div className="space-y-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </Card>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="animate-soft-fade space-y-6">
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux clients
        </Link>

        <Card className="border-[#E5E7EB] bg-white px-6 py-16 text-center shadow-none">
          <h1 className="text-[16px] font-semibold text-[#111827]">
            Client introuvable
          </h1>
          <p className="mt-1.5 text-[13px] text-[#717784]">
            Ce client a peut-être été supprimé ou n&apos;existe plus.
          </p>
          <Link
            href="/clients"
            className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white hover:bg-[#27272A]"
          >
            Voir tous les clients
          </Link>
        </Card>
      </div>
    );
  }

  const initials = client.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="animate-soft-fade space-y-6">
      {/* En-tête fiche client */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Clients
          </Link>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[13px] font-semibold text-white">
              {initials || <User className="h-4 w-4" />}
            </span>
            <div>
              <h1 className="text-[21px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[23px]">
                {client.name}
              </h1>
              {client.contactName && (
                <p className="text-[12.5px] text-[#717784]">
                  Contact : {client.contactName}
                </p>
              )}
            </div>
          </div>
        </div>

        <Link
          href={`/invoices/new?clientId=${encodeURIComponent(client.id)}`}
          className="inline-flex h-9.5 w-fit items-center gap-1.5 rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.97]"
        >
          <Plus className="h-4 w-4" />
          Nouvelle facture
        </Link>
      </div>

      {/* Coordonnées + 3 mini-indicateurs financiers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="border-[#E5E7EB] bg-white p-5 shadow-none lg:col-span-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            Coordonnées
          </p>
          <div className="mt-3 space-y-2.5 text-[13px] text-[#374151]">
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
              <span className="truncate">{client.email || "Non renseigné"}</span>
            </p>
            <p className="flex items-center gap-2.5 tabular-nums">
              <Phone className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
              <span>{client.phone || "Non renseigné"}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
              <span>{client.address || "Non renseignée"}</span>
            </p>
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none">
            <p className="text-[12.5px] font-medium text-[#6B7280]">
              Total facturé
            </p>
            <p className="mt-3 text-[20px] font-bold text-[#111827] tabular-nums">
              {formatMoney(summary.totalInvoiced, currency)}
            </p>
            <p className="mt-1 text-[12px] text-[#717784]">
              {clientInvoices.length}{" "}
              {clientInvoices.length > 1 ? "factures" : "facture"}
            </p>
          </Card>

          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none">
            <p className="text-[12.5px] font-medium text-[#6B7280]">
              Déjà encaissé
            </p>
            <p className="mt-3 text-[20px] font-bold text-[#15803D] tabular-nums">
              {formatMoney(summary.totalPaid, currency)}
            </p>
            <p className="mt-1 text-[12px] text-[#717784]">Règlements reçus</p>
          </Card>

          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none">
            <p className="text-[12.5px] font-medium text-[#6B7280]">
              Reste à payer
            </p>
            <p
              className={
                summary.totalRemaining > 0
                  ? "mt-3 text-[20px] font-bold text-[#C2410C] tabular-nums"
                  : "mt-3 text-[20px] font-bold text-[#111827] tabular-nums"
              }
            >
              {formatMoney(summary.totalRemaining, currency)}
            </p>
            <p className="mt-1 text-[12px] text-[#717784]">
              {summary.totalRemaining > 0 ? "Solde dû" : "À jour"}
            </p>
          </Card>
        </div>
      </div>

      {/* Liste des factures de ce client */}
      <Card className="overflow-hidden border-[#E5E7EB] bg-white shadow-none">
        <div className="border-b border-[#EFEFF2] px-5 py-4 sm:px-6">
          <h2 className="text-[15.5px] font-semibold text-[#111827]">
            Factures de {client.name}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#717784]">
            Cliquez sur une facture pour consulter son détail, télécharger le
            PDF ou enregistrer un paiement.
          </p>
        </div>

        {clientInvoices.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-[14px] font-medium text-[#111827]">
              Aucune facture pour ce client
            </p>
            <Link
              href={`/invoices/new?clientId=${encodeURIComponent(client.id)}`}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white hover:bg-[#27272A]"
            >
              <Plus className="h-4 w-4" />
              Créer sa première facture
            </Link>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#EFEFF2] text-[12.5px] font-medium text-[#6B7280]">
                    <th className="py-3.5 pl-6 pr-4 font-medium">Numéro</th>
                    <th className="px-4 py-3.5 font-medium">Émission</th>
                    <th className="px-4 py-3.5 font-medium">Échéance</th>
                    <th className="px-4 py-3.5 font-medium">Statut</th>
                    <th className="py-3.5 pl-4 pr-6 text-right font-medium">
                      Montant
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F5] text-[13.5px]">
                  {clientInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => router.push(`/invoices/${inv.id}`)}
                      className="cursor-pointer transition-colors hover:bg-[#FAFAFB]"
                    >
                      <td className="py-4 pl-6 pr-4 font-medium text-[#111827] tabular-nums">
                        {inv.number}
                      </td>
                      <td className="px-4 py-4 text-[#6B7280] tabular-nums">
                        {formatDateDMY(inv.issueDate)}
                      </td>
                      <td className="px-4 py-4 text-[#6B7280] tabular-nums">
                        {formatDateDMY(inv.dueDate)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                        <p className="font-semibold text-[#111827] tabular-nums">
                          {formatMoney(inv.total, currency)}
                        </p>
                        {inv.amountPaid > 0 && inv.remainingAmount > 0 && (
                          <p className="mt-0.5 text-[11.5px] font-medium text-[#6D28D9] tabular-nums">
                            Reste {formatMoney(inv.remainingAmount, currency)}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#F1F2F5] md:hidden">
              {clientInvoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => router.push(`/invoices/${inv.id}`)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors active:bg-[#F9FAFB] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#111827] tabular-nums">
                      {inv.number}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#717784] tabular-nums">
                      {formatDateDMY(inv.issueDate)}
                    </p>
                    <div className="mt-1.5">
                      <StatusBadge status={inv.status} />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="text-right">
                      <p className="text-[13.5px] font-semibold text-[#111827] tabular-nums">
                        {formatMoney(inv.total, currency)}
                      </p>
                      {inv.amountPaid > 0 && inv.remainingAmount > 0 && (
                        <p className="text-[11px] font-medium text-[#6D28D9] tabular-nums">
                          Reste {formatMoney(inv.remainingAmount, currency)}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
