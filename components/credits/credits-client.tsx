"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  buyCreditsAction,
  confirmCreditPurchaseAction,
} from "@/actions/credits";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CREDIT_PACKS,
  CREDIT_PACK_CURRENCY,
  INVOICE_CREDIT_COST,
  SUBSCRIPTION_PLANS,
  formatSubscriptionEnd,
  invoicesForCredits,
  type CreditPurchaseRecord,
  type CreditPurchaseStatus,
} from "@/lib/credits";
import { formatDateDMY } from "@/lib/dates";
import { useAppStore } from "@/lib/mock-store";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

// Un paiement mobile money peut être confirmé quelques secondes après le retour.
const CONFIRM_ATTEMPTS = 25;
const CONFIRM_DELAY_MS = 5_000;

const PURCHASE_STATUS: Record<
  CreditPurchaseStatus,
  { label: string; className: string }
> = {
  completed: { label: "Payé", className: "border-[#15803D] text-[#15803D]" },
  pending: { label: "En attente", className: "border-[#C2410C] text-[#C2410C]" },
  failed: { label: "Échoué", className: "border-[#D1D5DB] text-[#6B7280]" },
};

// Wave est refusé par Maketou depuis le 29/12/2026, Orange Money fonctionne.
// Mettre à null dès que Maketou a rétabli Wave.
const PAYMENT_NOTICE: string | null =
  "Payez de préférence avec Orange Money : les paiements par Wave sont momentanément perturbés.";

type Banner = { tone: "info" | "success" | "error"; text: string };

const RESULT_BANNERS: Record<
  "completed" | "failed" | "pending" | "unavailable",
  Banner
> = {
  completed: {
    tone: "success",
    text: "Paiement confirmé : votre compte a été mis à jour.",
  },
  failed: {
    tone: "error",
    text: "Le paiement n'a pas abouti. Réessayez avec un autre moyen de paiement. Si vous avez été débité, votre compte sera mis à jour dès que Maketou confirmera le paiement.",
  },
  pending: {
    tone: "info",
    text: "Paiement en cours de validation. Votre compte sera mis à jour dès sa confirmation, vous pouvez quitter cette page.",
  },
  unavailable: {
    tone: "info",
    text: "Impossible de vérifier le paiement pour l'instant. Réessayez dans quelques minutes.",
  },
};

interface OfferCardProps {
  name: string;
  amount: number;
  description: string;
  action: string;
  buying: boolean;
  disabled: boolean;
  onBuy: () => void;
}

function OfferCard({
  name,
  amount,
  description,
  action,
  buying,
  disabled,
  onBuy,
}: OfferCardProps) {
  return (
    <Card className="flex flex-col border-[#E5E7EB] p-5 shadow-none">
      <h3 className="text-[14px] font-semibold text-[#111827]">{name}</h3>
      <p className="mt-2 text-[22px] font-bold text-[#111827] tabular-nums">
        {formatMoney(amount, CREDIT_PACK_CURRENCY)}
      </p>
      <p className="mt-1 text-[13px] text-[#6B7280]">{description}</p>
      <button
        type="button"
        disabled={disabled}
        onClick={onBuy}
        aria-label={`${action} : ${name}`}
        className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13px] font-semibold text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
      >
        {buying && <Loader2 className="h-4 w-4 animate-spin" />}
        {buying ? "Redirection…" : action}
      </button>
    </Card>
  );
}

interface CreditsPageClientProps {
  purchases: CreditPurchaseRecord[];
  returningPurchaseId?: string;
}

export function CreditsPageClient({
  purchases,
  returningPurchaseId,
}: CreditsPageClientProps) {
  const router = useRouter();
  const { credits, subscriptionUntil } = useAppStore();
  const [buyingPackId, setBuyingPackId] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<Banner | null>(
    returningPurchaseId
      ? { tone: "info", text: "Vérification de votre paiement…" }
      : null
  );

  useEffect(() => {
    if (!returningPurchaseId) return;
    let cancelled = false;

    const confirm = async () => {
      let result: Banner = RESULT_BANNERS.pending;
      for (let attempt = 0; attempt < CONFIRM_ATTEMPTS; attempt += 1) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, CONFIRM_DELAY_MS));
        }
        if (cancelled) return;
        try {
          const res = await confirmCreditPurchaseAction(returningPurchaseId);
          if (!res.ok) {
            result = { tone: "error", text: res.error };
            break;
          }
          result = RESULT_BANNERS[res.status];
          if (res.status === "completed" || res.status === "failed") break;
        } catch {
          result = RESULT_BANNERS.unavailable;
        }
      }
      if (cancelled) return;
      setBanner(result);
      // Retire l'achat de l'URL pour ne pas le revérifier à chaque rechargement.
      router.replace("/credits");
    };

    void confirm();
    return () => {
      cancelled = true;
    };
  }, [returningPurchaseId, router]);

  // Client qui a payé puis fermé l'onglet : son dernier achat en attente est
  // revérifié discrètement à l'ouverture de la page.
  const pendingId = purchases.find((p) => p.status === "pending")?.id;
  useEffect(() => {
    if (returningPurchaseId || !pendingId) return;
    let cancelled = false;
    confirmCreditPurchaseAction(pendingId)
      .then((res) => {
        if (!cancelled && res.ok && res.status === "completed") {
          setBanner(RESULT_BANNERS.completed);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pendingId, returningPurchaseId]);

  const handleBuy = async (packId: string) => {
    setBuyingPackId(packId);
    setBanner(null);
    try {
      const res = await buyCreditsAction(packId);
      if (res.ok) {
        window.location.assign(res.checkoutUrl);
        return;
      }
      setBanner({ tone: "error", text: res.error });
    } catch {
      setBanner({
        tone: "error",
        text: "Une erreur est survenue. Veuillez réessayer.",
      });
    }
    setBuyingPackId(null);
  };

  const handleCheck = async (purchaseId: string) => {
    setCheckingId(purchaseId);
    try {
      const res = await confirmCreditPurchaseAction(purchaseId);
      setBanner(
        res.ok ? RESULT_BANNERS[res.status] : { tone: "error", text: res.error }
      );
    } catch {
      setBanner(RESULT_BANNERS.unavailable);
    }
    setCheckingId(null);
  };

  const invoicesLeft = invoicesForCredits(credits);

  return (
    <div className="animate-soft-fade space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
          Crédits et abonnement
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6B7280]">
          Payez à la facture avec des crédits ({INVOICE_CREDIT_COST} par facture
          émise) ou prenez un abonnement illimité. Les brouillons sont gratuits.
        </p>
      </div>

      {banner && (
        <div
          role="status"
          className={cn(
            "rounded-lg border px-3.5 py-2.5 text-[13px]",
            banner.tone === "success" &&
              "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]",
            banner.tone === "error" &&
              "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
            banner.tone === "info" && "border-[#E5E7EB] bg-white text-[#374151]"
          )}
        >
          {banner.text}
        </div>
      )}

      <Card className="border-[#E5E7EB] p-5 shadow-none sm:p-6">
        <p className="text-[13px] text-[#6B7280]">Solde actuel</p>
        <p className="mt-1 text-[30px] font-bold tracking-[-0.02em] text-[#111827] tabular-nums">
          {credits} {credits > 1 ? "crédits" : "crédit"}
        </p>
        <p className="mt-1 text-[13px] text-[#6B7280]">
          {subscriptionUntil
            ? "Vos crédits sont conservés pendant votre abonnement."
            : invoicesLeft === 0
            ? "Pas assez de crédits pour émettre une facture."
            : `De quoi émettre ${invoicesLeft} ${invoicesLeft > 1 ? "factures" : "facture"}.`}
        </p>
      </Card>

      {subscriptionUntil && (
        <Card className="border-[#BBF7D0] bg-[#F0FDF4] p-5 shadow-none sm:p-6">
          <p className="text-[14px] font-semibold text-[#166534]">
            Abonnement actif : factures illimitées
          </p>
          <p className="mt-1 text-[13px] text-[#166534]">
            Jusqu&apos;au {formatSubscriptionEnd(subscriptionUntil)} (heure de
            Dakar). Racheter un abonnement ajoute des jours à cette date.
          </p>
        </Card>
      )}

      {PAYMENT_NOTICE && (
        <p className="rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2.5 text-[13px] text-[#9A3412]">
          {PAYMENT_NOTICE}
        </p>
      )}

      <div>
        <h2 className="text-[16px] font-semibold text-[#111827]">Abonnements</h2>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">
          Factures illimitées pendant toute la durée. Payé une fois, sans
          renouvellement automatique.
        </p>
      </div>
      <section aria-label="Abonnements" className="grid gap-4 sm:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <OfferCard
            key={plan.id}
            name={plan.name}
            amount={plan.amount}
            description={`${plan.days} ${plan.days > 1 ? "jours" : "jour (24 h)"} de factures illimitées`}
            action="S'abonner"
            buying={buyingPackId === plan.id}
            disabled={buyingPackId !== null}
            onBuy={() => void handleBuy(plan.id)}
          />
        ))}
      </section>

      <div>
        <h2 className="text-[16px] font-semibold text-[#111827]">
          Packs de crédits
        </h2>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">
          Sans limite de durée.
        </p>
      </div>
      <section aria-label="Packs de crédits" className="grid gap-4 sm:grid-cols-3">
        {CREDIT_PACKS.map((pack) => (
          <OfferCard
            key={pack.id}
            name={pack.name}
            amount={pack.amount}
            description={`${pack.credits} crédits, soit ${invoicesForCredits(pack.credits)} factures`}
            action="Acheter"
            buying={buyingPackId === pack.id}
            disabled={buyingPackId !== null}
            onBuy={() => void handleBuy(pack.id)}
          />
        ))}
      </section>
      <p className="text-[12.5px] text-[#6B7280]">
        Paiement sécurisé par Maketou. Si un moyen de paiement est refusé,
        revenez en arrière sur la page de paiement et choisissez-en un autre.
      </p>

      {purchases.length > 0 && (
        <Card className="border-[#E5E7EB] shadow-none">
          <CardHeader>
            <CardTitle>Mes achats</CardTitle>
          </CardHeader>
          <ul className="divide-y divide-[#F0F1F4] border-t border-[#F0F1F4]">
            {purchases.map((purchase) => {
              const status = PURCHASE_STATUS[purchase.status];
              return (
                <li
                  key={purchase.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[13px]"
                >
                  <div>
                    <p className="font-medium text-[#111827]">
                      {purchase.packName} ·{" "}
                      {purchase.subscriptionDays
                        ? `${purchase.subscriptionDays} ${purchase.subscriptionDays > 1 ? "jours" : "jour"}`
                        : `${purchase.credits} crédits`}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#6B7280]">
                      {formatDateDMY(purchase.createdAt)} ·{" "}
                      {formatMoney(purchase.amount, purchase.currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {purchase.status === "pending" && (
                      <button
                        type="button"
                        disabled={checkingId !== null}
                        onClick={() => void handleCheck(purchase.id)}
                        className="text-[12.5px] font-medium text-[#111827] underline underline-offset-2 disabled:opacity-50 cursor-pointer"
                      >
                        {checkingId === purchase.id
                          ? "Vérification…"
                          : "Vérifier"}
                      </button>
                    )}
                    <span
                      className={cn(
                        "rounded-full border bg-white px-2 py-0.5 text-[11.5px] font-medium",
                        status.className
                      )}
                    >
                      {status.label}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
