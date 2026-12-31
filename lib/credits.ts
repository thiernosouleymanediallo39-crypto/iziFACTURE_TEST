/**
 * Règles du système de crédits.
 * Le débit et le bonus réels sont appliqués par Postgres : toute modification de
 * ces deux constantes exige aussi une migration
 * (voir supabase/migrations/202612290003_subscriptions.sql pour le coût et
 * 202612290001_credits.sql pour le bonus).
 */
export const INVOICE_CREDIT_COST = 3;
export const WELCOME_CREDITS = 15;

export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  /** Prix entier en FCFA (XOF). */
  amount: number;
}

export const CREDIT_PACK_CURRENCY = "XOF";

/** Tarifs des packs : modifiables librement ici, sans migration. */
export const CREDIT_PACKS: readonly CreditPack[] = [
  { id: "starter", name: "Découverte", credits: 15, amount: 1_000 },
  { id: "pro", name: "Pro", credits: 60, amount: 3_500 },
  { id: "business", name: "Business", credits: 150, amount: 7_500 },
];

export interface SubscriptionPlan {
  id: string;
  name: string;
  /** Durée ajoutée à l'abonnement. */
  days: number;
  /** Prix entier en FCFA (XOF). */
  amount: number;
}

/**
 * Abonnements : factures illimitées pendant la durée, payés d'avance et sans
 * renouvellement automatique. Tarifs modifiables librement ici, sans migration.
 */
export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = [
  { id: "daily", name: "Jour", days: 1, amount: 2_900 },
  { id: "weekly", name: "Semaine", days: 7, amount: 6_900 },
  { id: "monthly", name: "Mois", days: 30, amount: 12_900 },
];

export interface Offer {
  id: string;
  name: string;
  amount: number;
  credits: number;
  /** Null pour un pack de crédits. */
  subscriptionDays: number | null;
}

/** Retrouve un pack ou un abonnement vendu, avec son prix officiel. */
export function getOffer(offerId: string): Offer | undefined {
  const pack = getCreditPack(offerId);
  if (pack) return { ...pack, subscriptionDays: null };
  const plan = SUBSCRIPTION_PLANS.find((item) => item.id === offerId);
  return (
    plan && {
      id: plan.id,
      name: `Abonnement ${plan.name.toLowerCase()}`,
      amount: plan.amount,
      credits: 0,
      subscriptionDays: plan.days,
    }
  );
}

const SUBSCRIPTION_END_FORMAT = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  // Fuseau fixe : même texte rendu par le serveur et par le navigateur.
  timeZone: "Africa/Dakar",
});

/** Exemple : "05/01/2027 à 14:30". */
export function formatSubscriptionEnd(isoDate: string): string {
  const parts = SUBSCRIPTION_END_FORMAT.formatToParts(new Date(isoDate));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} à ${get("hour")}:${get("minute")}`;
}

export function getCreditPack(packId: string): CreditPack | undefined {
  return CREDIT_PACKS.find((pack) => pack.id === packId);
}

export function invoicesForCredits(credits: number): number {
  return Math.floor(Math.max(0, credits) / INVOICE_CREDIT_COST);
}

export const INSUFFICIENT_CREDITS_MESSAGE = `Crédits insuffisants : il faut ${INVOICE_CREDIT_COST} crédits pour émettre une facture. Achetez des crédits ou un abonnement depuis la page Crédits, ou enregistrez un brouillon.`;

/** Reconnaît l'exception levée par le trigger `invoices_charge_credits`. */
export function isInsufficientCreditsError(
  error: { message?: string } | null | undefined
): boolean {
  return Boolean(error?.message?.includes("INSUFFICIENT_CREDITS"));
}

export type CreditPurchaseStatus = "pending" | "completed" | "failed";

export interface CreditPurchaseRecord {
  id: string;
  packName: string;
  credits: number;
  subscriptionDays: number | null;
  amount: number;
  currency: string;
  status: CreditPurchaseStatus;
  createdAt: string;
}
