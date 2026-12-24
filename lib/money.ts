import { getCurrencySymbol } from "@/lib/currencies";

/**
 * Formate un montant entier dans la devise choisie (FCFA, GNF, GMD, €, $, etc.).
 * Remplace les espaces insécables fines (U+202F) par des espaces standards
 * afin d'assurer un rendu uniforme à l'écran comme dans les exports PDF.
 *
 * Exemples :
 * - formatMoney(250000, "XOF") -> "250 000 FCFA"
 * - formatMoney(250000, "GNF") -> "250 000 GNF"
 * - formatMoney(250000, "GMD") -> "250 000 GMD"
 * - formatMoney(250000, "EUR") -> "250 000 €"
 * - formatMoney(250000, "USD") -> "250 000 $"
 */
export function formatMoney(amount: number, currencyCodeOrLabel = "XOF"): string {
  const safeInt = Math.round(amount);
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  })
    .format(safeInt)
    .replace(/[\u202F\u00A0]/g, " ");

  const displaySymbol = getCurrencySymbol(currencyCodeOrLabel);
  return `${formatted} ${displaySymbol}`;
}

/**
 * Formate une saisie numérique brute avec des espaces séparateurs de milliers
 * pendant la frappe (ex : "5000" -> "5 000", "16402" -> "16 402").
 */
export function formatMoneyInputValue(raw: string | number): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  const cleaned = digits.replace(/^0+(?=\d)/, "");
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/**
 * Extrait l'entier positif depuis une chaîne montant formatée (ex : "5 000 FCFA" -> 5000).
 */
export function parseMoneyInputValue(raw: string | number): number {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Formate un montant entier de façon compacte pour les axes de graphiques.
 */
export function formatCompactFCFA(amount: number): string {
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    const formatted = millions
      .toFixed(millions >= 10 ? 0 : 1)
      .replace(".", ",")
      .replace(/,0$/, "");
    return `${formatted} M`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)} k`;
  }
  return String(Math.round(amount));
}
