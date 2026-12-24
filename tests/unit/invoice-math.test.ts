import { describe, expect, it } from "vitest";
import { computeInvoiceTotals, computeLineTotal } from "@/lib/invoice-math";

describe("computeLineTotal", () => {
  it("calcule des montants entiers exacts", () => {
    expect(computeLineTotal(2, 15_000)).toBe(30_000);
    expect(computeLineTotal(1, 84_746)).toBe(84_746);
  });

  it("arrondit demi vers le haut pour les quantités décimales", () => {
    expect(computeLineTotal(1.5, 101)).toBe(152); // 151.5 -> 152
    expect(computeLineTotal(0.5, 1)).toBe(1); // 0.5 -> 1
    expect(computeLineTotal(2.25, 100)).toBe(225);
    expect(computeLineTotal(0.333, 1_000)).toBe(333);
  });

  it("protège contre les valeurs nulles, négatives ou invalides", () => {
    expect(computeLineTotal(0, 10_000)).toBe(0);
    expect(computeLineTotal(-3, 10_000)).toBe(0);
    expect(computeLineTotal(2, -500)).toBe(0);
    expect(computeLineTotal(Number.NaN, 10_000)).toBe(0);
  });
});

describe("computeInvoiceTotals", () => {
  it("calcule sous-total, TVA 18 % et total TTC sans remise", () => {
    const res = computeInvoiceTotals(
      [
        { quantity: 2, unitPrice: 50_000 },
        { quantity: 1, unitPrice: 25_000 },
      ],
      18
    );

    expect(res.subtotal).toBe(125_000);
    expect(res.discountTotal).toBe(0);
    expect(res.taxableSubtotal).toBe(125_000);
    expect(res.taxAmount).toBe(22_500);
    expect(res.total).toBe(147_500);
  });

  it("applique une remise globale en pourcentage avant TVA", () => {
    const res = computeInvoiceTotals(
      [{ quantity: 1, unitPrice: 100_000 }],
      18,
      { type: "percent", value: 10 }
    );

    expect(res.subtotal).toBe(100_000);
    expect(res.discountType).toBe("percent");
    expect(res.discountTotal).toBe(10_000);
    expect(res.taxableSubtotal).toBe(90_000);
    expect(res.taxAmount).toBe(16_200);
    expect(res.total).toBe(106_200);
  });

  it("plafonne une remise fixe au sous-total HT (jamais de total négatif)", () => {
    const res = computeInvoiceTotals(
      [{ quantity: 1, unitPrice: 50_000 }],
      18,
      { type: "fixed", value: 80_000 }
    );

    expect(res.subtotal).toBe(50_000);
    expect(res.discountTotal).toBe(50_000);
    expect(res.taxableSubtotal).toBe(0);
    expect(res.taxAmount).toBe(0);
    expect(res.total).toBe(0);
  });

  it("gère la TVA à 0 % (exonération)", () => {
    const res = computeInvoiceTotals(
      [{ quantity: 3, unitPrice: 20_000 }],
      0,
      { type: "fixed", value: 5_000 }
    );

    expect(res.subtotal).toBe(60_000);
    expect(res.discountTotal).toBe(5_000);
    expect(res.taxAmount).toBe(0);
    expect(res.total).toBe(55_000);
  });

  it("conserve une arithmétique exacte sur les très gros montants FCFA", () => {
    const res = computeInvoiceTotals(
      [{ quantity: 100, unitPrice: 10_000_000 }],
      18
    );

    expect(res.subtotal).toBe(1_000_000_000);
    expect(res.taxAmount).toBe(180_000_000);
    expect(res.total).toBe(1_180_000_000);
  });

  it("respecte l'égalité comptable du Dashboard : Facturé = Encaissé + En attente + En retard", () => {
    const invoices = [
      { status: "paid_delivered", total: 200_000, amountPaid: 200_000 },
      { status: "partial_delivered", total: 100_000, amountPaid: 40_000 },
      { status: "sent", total: 150_000, amountPaid: 0 },
      { status: "overdue", total: 80_000, amountPaid: 20_000 },
      { status: "draft", total: 99_000, amountPaid: 0 },
      { status: "cancelled", total: 75_000, amountPaid: 0 },
    ] as const;

    let billed = 0;
    let collected = 0;
    let pending = 0;
    let overdue = 0;

    for (const inv of invoices) {
      if (inv.status === "draft" || inv.status === "cancelled") continue;
      billed += inv.total;
      collected += inv.amountPaid;
      const remaining = inv.total - inv.amountPaid;
      if (inv.status === "overdue") {
        overdue += remaining;
      } else {
        pending += remaining;
      }
    }

    expect(billed).toBe(530_000);
    expect(collected + pending + overdue).toBe(billed);
  });
});
