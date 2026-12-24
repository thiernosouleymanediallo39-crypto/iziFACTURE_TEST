export type DiscountType = "none" | "percent" | "fixed";

export interface DiscountInput {
  type: DiscountType;
  value: number;
}

export interface InvoiceLineInput {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface ComputedInvoiceTotals {
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountTotal: number;
  taxableSubtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

/**
 * Division entière avec arrondi demi vers le haut (BigInt exact, sans dérive flottante).
 */
function roundHalfUpDiv(numerator: bigint, denominator: bigint): bigint {
  if (numerator <= 0n || denominator <= 0n) return 0n;
  return (numerator * 2n + denominator) / (2n * denominator);
}

/**
 * Calcule le total HT d'une ligne arrondi à l'entier (demi vers le haut).
 * Quantités traitées en millièmes (précision numeric(12,3)), prix en entiers.
 */
export function computeLineTotal(quantity: number, unitPrice: number): number {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const safePrice =
    Number.isFinite(unitPrice) && unitPrice > 0 ? Math.round(unitPrice) : 0;
  if (safeQty === 0 || safePrice === 0) return 0;

  const qtyMilli = BigInt(Math.round(safeQty * 1000));
  const priceInt = BigInt(safePrice);
  return Number(roundHalfUpDiv(qtyMilli * priceInt, 1000n));
}

/**
 * Calcule le sous-total HT, la remise globale éventuelle (% ou montant fixe plafonné au sous-total),
 * la base imposable, la TVA (en points de base) et le total TTC en entiers.
 */
export function computeInvoiceTotals(
  items: Pick<InvoiceLineInput, "quantity" | "unitPrice">[],
  taxRate = 18,
  discount?: DiscountInput
): ComputedInvoiceTotals {
  let subtotalBig = 0n;
  for (const item of items) {
    subtotalBig += BigInt(computeLineTotal(item.quantity, item.unitPrice));
  }

  const discountType: DiscountType = discount?.type ?? "none";
  const rawDiscountValue =
    discount && Number.isFinite(discount.value) && discount.value > 0
      ? discount.value
      : 0;

  let discountTotalBig = 0n;
  let normalizedDiscountValue = 0;

  if (discountType === "percent" && rawDiscountValue > 0) {
    normalizedDiscountValue = Math.min(100, rawDiscountValue);
    const pctBp = BigInt(Math.round(normalizedDiscountValue * 100));
    discountTotalBig = roundHalfUpDiv(subtotalBig * pctBp, 10000n);
  } else if (discountType === "fixed" && rawDiscountValue > 0) {
    const fixedInt = BigInt(Math.round(rawDiscountValue));
    discountTotalBig = fixedInt > subtotalBig ? subtotalBig : fixedInt;
    normalizedDiscountValue = Number(fixedInt);
  }

  if (discountTotalBig > subtotalBig) {
    discountTotalBig = subtotalBig;
  }

  const taxableSubtotalBig = subtotalBig - discountTotalBig;
  const safeTaxRate =
    Number.isFinite(taxRate) && taxRate >= 0 ? Math.min(100, taxRate) : 0;
  const taxBp = BigInt(Math.round(safeTaxRate * 100));
  const taxAmountBig = roundHalfUpDiv(taxableSubtotalBig * taxBp, 10000n);
  const totalBig = taxableSubtotalBig + taxAmountBig;

  return {
    subtotal: Number(subtotalBig),
    discountType: discountTotalBig > 0n ? discountType : "none",
    discountValue: normalizedDiscountValue,
    discountTotal: Number(discountTotalBig),
    taxableSubtotal: Number(taxableSubtotalBig),
    taxRate: safeTaxRate,
    taxAmount: Number(taxAmountBig),
    total: Number(totalBig),
  };
}
