import { describe, expect, it } from "vitest";
import {
  clientSchema,
  companySettingsSchema,
  invoiceSchema,
  paymentSchema,
  productSchema,
} from "@/lib/validation/schemas";
import { buildInvoicesCsv } from "@/lib/export-csv";
import type { InvoiceRecord } from "@/lib/mock-store";

describe("Zod validation schemas", () => {
  it("valide un client correct et rejette un nom trop court ou email invalide", () => {
    expect(
      clientSchema.safeParse({
        type: "company",
        name: "Teranga Logistique SARL",
        email: "contact@teranga.sn",
        phone: "+221 77 123 45 67",
      }).success
    ).toBe(true);

    const bad = clientSchema.safeParse({
      name: "A",
      email: "pas-un-email",
    });
    expect(bad.success).toBe(false);
  });

  it("refuse une date d'échéance antérieure à la date d'émission", () => {
    const res = invoiceSchema.safeParse({
      clientId: "cli-01",
      issueDate: "2026-04-15",
      dueDate: "2026-04-10",
      taxRate: 18,
      discountType: "percent",
      discountValue: 10,
      items: [
        { id: "1", description: "Sac de riz", quantity: 2, unitPrice: 15_000 },
      ],
    });
    expect(res.success).toBe(false);
  });

  it("valide un paiement partiel et rejette un montant nul", () => {
    expect(
      paymentSchema.safeParse({
        amount: 50_000,
        method: "Wave",
        paidOn: "2026-04-15",
      }).success
    ).toBe(true);

    expect(
      paymentSchema.safeParse({
        amount: 0,
        method: "Wave",
        paidOn: "2026-04-15",
      }).success
    ).toBe(false);
  });

  it("valide les produits et paramètres entreprise", () => {
    expect(
      productSchema.safeParse({
        description: "Pomme de terre",
        lastUnitPrice: 6_000,
        unit: "Unité",
      }).success
    ).toBe(true);

    expect(
      companySettingsSchema.safeParse({
        name: "Teranga Digital SARL",
        legalForm: "SARL",
        email: "koto@izifacture.sn",
        phone: "+221 77 123 45 67",
        address: "Plateau",
        city: "Dakar",
        country: "Sénégal",
        currency: "XOF",
        taxIdLabel: "NINEA",
        taxId: "008492174",
        rccm: "SN-DKR-2023",
        invoicePrefix: "FAC",
        defaultTaxRate: 18,
        defaultPaymentTermsDays: 15,
      }).success
    ).toBe(true);
  });
});

describe("buildInvoicesCsv", () => {
  it("génère un CSV UTF-8 avec BOM et neutralise les injections de formules Excel", () => {
    const mockInvoice: InvoiceRecord = {
      id: "inv-1",
      number: "FAC-2026-0001",
      clientId: "cli-1",
      clientName: "=CMD('calc')",
      clientEmail: "test@example.com",
      clientPhone: "+221 77 000 00 00",
      clientAddress: "Dakar",
      issueDate: "2026-04-15",
      dueDate: "2026-04-30",
      items: [],
      taxRate: 18,
      discountType: "fixed",
      discountValue: 5_000,
      discountTotal: 5_000,
      subtotal: 100_000,
      taxAmount: 17_100,
      total: 112_100,
      payments: [],
      amountPaid: 50_000,
      remainingAmount: 62_100,
      status: "partial_delivered",
    };

    const csv = buildInvoicesCsv([mockInvoice], "XOF");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("FAC-2026-0001;'=CMD('calc')");
    expect(csv).toContain("Acompte · Livré");
    expect(csv).toContain("112100;50000;62100");
  });
});
