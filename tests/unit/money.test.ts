import { describe, expect, it } from "vitest";
import {
  formatCompactFCFA,
  formatMoney,
  formatMoneyInputValue,
  parseMoneyInputValue,
} from "@/lib/money";
import { ALL_WORLD_CURRENCIES } from "@/lib/currencies";

describe("formatMoney", () => {
  it("formate les montants entiers avec des espaces standards compatibles PDF", () => {
    const out = formatMoney(1_250_000, "XOF");
    expect(out).toBe("1 250 000 FCFA");
    // Aucun caractère U+202F ni U+00A0 (qui casseraient les glyphes PDF)
    expect(out).not.toMatch(/[\u202F\u00A0]/);
  });

  it("prend en charge les principales devises africaines et mondiales", () => {
    expect(formatMoney(50_000, "GNF")).toBe("50 000 GNF");
    expect(formatMoney(12_500, "GMD")).toBe("12 500 GMD");
    expect(formatMoney(1_500, "EUR")).toBe("1 500 €");
    expect(formatMoney(2_000, "USD")).toBe("2 000 $");
    expect(ALL_WORLD_CURRENCIES.length).toBeGreaterThanOrEqual(150);
  });

  it("formate les montants compacts pour les axes", () => {
    expect(formatCompactFCFA(4_500_000)).toBe("4,5 M");
    expect(formatCompactFCFA(12_000_000)).toBe("12 M");
    expect(formatCompactFCFA(250_000)).toBe("250 k");
  });

  it("formate et parse les saisies montant avec séparateurs de milliers en direct", () => {
    expect(formatMoneyInputValue("5000")).toBe("5 000");
    expect(formatMoneyInputValue("16402")).toBe("16 402");
    expect(formatMoneyInputValue("1250000")).toBe("1 250 000");
    expect(formatMoneyInputValue("005000")).toBe("5 000");
    expect(formatMoneyInputValue("")).toBe("");
    expect(parseMoneyInputValue("5 000 FCFA")).toBe(5_000);
    expect(parseMoneyInputValue("16 402")).toBe(16_402);
    expect(parseMoneyInputValue("")).toBe(0);
  });
});
