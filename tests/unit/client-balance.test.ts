import { describe, expect, it } from "vitest";
import {
  getClientOutstandingSummary,
  getClientPriorUnpaidSummary,
} from "@/lib/client-balance";
import type { InvoiceRecord } from "@/lib/mock-store";

function makeInvoice(overrides: Partial<InvoiceRecord>): InvoiceRecord {
  return {
    id: "inv-1",
    number: "FAC-2026-0001",
    clientId: "cli-amina",
    clientName: "Amina Ndiaye",
    clientEmail: "amina@example.com",
    clientPhone: "+221 76 319 45 88",
    clientAddress: "Dakar",
    issueDate: "2026-03-16",
    dueDate: "2026-03-31",
    items: [],
    taxRate: 18,
    subtotal: 100_000,
    taxAmount: 0,
    total: 100_000,
    payments: [],
    amountPaid: 0,
    remainingAmount: 100_000,
    status: "sent",
    ...overrides,
  };
}

describe("client-balance", () => {
  it("détecte un reste d'acompte antérieur sur la dernière facture d'un client", () => {
    const latestInvoice = makeInvoice({
      id: "inv-new",
      number: "FAC-2026-0016",
      issueDate: "2026-12-20",
      total: 16_402,
      amountPaid: 0,
      remainingAmount: 16_402,
      status: "delivered_not_paid",
    });

    const olderDepositInvoice = makeInvoice({
      id: "inv-old",
      number: "INV-345442-006",
      issueDate: "2026-03-16",
      total: 100_000,
      amountPaid: 50_000,
      remainingAmount: 50_000,
      status: "partial_delivered",
    });

    const paidInvoice = makeInvoice({
      id: "inv-paid",
      number: "INV-345442-002",
      issueDate: "2026-03-14",
      total: 125_000,
      amountPaid: 125_000,
      remainingAmount: 0,
      status: "paid_delivered",
    });

    const all = [latestInvoice, olderDepositInvoice, paidInvoice];
    const summary = getClientPriorUnpaidSummary(all, latestInvoice);

    expect(summary.totalRemaining).toBe(50_000);
    expect(summary.hasPartialDeposit).toBe(true);
    expect(summary.label).toBe("Reste d'acompte antérieur");
    expect(summary.cumulativeTotalDue).toBe(66_402);
    expect(summary.invoices.map((i) => i.number)).toEqual(["INV-345442-006"]);

    // L'ancienne facture ne compte pas la plus récente comme "antérieure"
    const oldSummary = getClientPriorUnpaidSummary(all, olderDepositInvoice);
    expect(oldSummary.totalRemaining).toBe(0);
  });

  it("exclut les brouillons, factures annulées et autres clients", () => {
    const current = makeInvoice({
      id: "inv-cur",
      issueDate: "2026-12-20",
      total: 20_000,
      remainingAmount: 20_000,
    });
    const draft = makeInvoice({
      id: "inv-draft",
      issueDate: "2026-12-01",
      status: "draft",
      remainingAmount: 30_000,
    });
    const cancelled = makeInvoice({
      id: "inv-cancel",
      issueDate: "2026-12-01",
      status: "cancelled",
      remainingAmount: 40_000,
    });
    const otherClient = makeInvoice({
      id: "inv-other",
      clientId: "cli-alpha",
      issueDate: "2026-12-01",
      status: "partial_delivered",
      amountPaid: 10_000,
      remainingAmount: 25_000,
    });

    const all = [current, draft, cancelled, otherClient];
    expect(getClientPriorUnpaidSummary(all, current).totalRemaining).toBe(0);
    expect(getClientOutstandingSummary(all, "cli-amina", current.id).totalRemaining).toBe(0);
  });
});
