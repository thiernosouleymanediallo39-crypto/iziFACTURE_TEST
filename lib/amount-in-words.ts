import { getCurrencyByCode } from "@/lib/currencies";

const UNITS = [
  "",
  "un",
  "deux",
  "trois",
  "quatre",
  "cinq",
  "six",
  "sept",
  "huit",
  "neuf",
  "dix",
  "onze",
  "douze",
  "treize",
  "quatorze",
  "quinze",
  "seize",
  "dix-sept",
  "dix-huit",
  "dix-neuf",
];

const TENS = [
  "",
  "dix",
  "vingt",
  "trente",
  "quarante",
  "cinquante",
  "soixante",
  "soixante",
  "quatre-vingt",
  "quatre-vingt",
];

function underHundred(n: number): string {
  if (n < 20) return UNITS[n];

  const ten = Math.floor(n / 10);
  const unit = n % 10;

  if (ten === 7 || ten === 9) {
    const remainder = 10 + unit;
    if (ten === 7 && unit === 1) return "soixante et onze";
    return `${TENS[ten]}-${UNITS[remainder]}`;
  }

  if (ten === 8) {
    if (unit === 0) return "quatre-vingts";
    return `quatre-vingt-${UNITS[unit]}`;
  }

  if (unit === 0) return TENS[ten];
  if (unit === 1) return `${TENS[ten]} et un`;
  return `${TENS[ten]}-${UNITS[unit]}`;
}

function underThousand(n: number): string {
  if (n === 0) return "";
  if (n < 100) return underHundred(n);

  const hundred = Math.floor(n / 100);
  const rest = n % 100;

  const hundredPart =
    hundred === 1
      ? "cent"
      : `${UNITS[hundred]} cent${rest === 0 ? "s" : ""}`;

  if (rest === 0) return hundredPart;
  return `${hundredPart} ${underHundred(rest)}`;
}

/**
 * Convertit un entier dans la devise choisie en toutes lettres (orthographe française).
 * Ex :
 * - montantEnLettres(100000, "XOF") -> "cent mille francs CFA"
 * - montantEnLettres(100000, "GNF") -> "cent mille francs guinéens"
 * - montantEnLettres(100000, "GMD") -> "cent mille dalasis gambiens"
 * - montantEnLettres(100000, "EUR") -> "cent mille euros"
 * - montantEnLettres(100000, "USD") -> "cent mille dollars américains"
 */
export function montantEnLettres(amount: number, currencyCode = "XOF"): string {
  const currency = getCurrencyByCode(currencyCode);
  const safe = Math.max(0, Math.round(amount));
  if (safe === 0) return `zéro ${currency.wordsSingular}`;

  const parts: string[] = [];

  const billions = Math.floor(safe / 1_000_000_000);
  const millions = Math.floor((safe % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((safe % 1_000_000) / 1_000);
  const remainder = safe % 1_000;

  if (billions > 0) {
    parts.push(
      `${underThousand(billions)} milliard${billions > 1 ? "s" : ""}`
    );
  }
  if (millions > 0) {
    parts.push(`${underThousand(millions)} million${millions > 1 ? "s" : ""}`);
  }
  if (thousands > 0) {
    if (thousands === 1) {
      parts.push("mille");
    } else {
      const thousandText = underThousand(thousands)
        .replace(/quatre-vingts$/, "quatre-vingt")
        .replace(/cents$/, "cent");
      parts.push(`${thousandText} mille`);
    }
  }
  if (remainder > 0) {
    parts.push(underThousand(remainder));
  }

  const numberWords = parts.join(" ").trim();
  const unitWord = safe <= 1 ? currency.wordsSingular : currency.wordsPlural;

  return `${numberWords} ${unitWord}`;
}
