import { describe, expect, it } from "vitest";
import { createInvoiceShareToken, isInvoiceShareToken } from "@/lib/invoice-share";
import type { CompanySettings, InvoiceRecord } from "@/lib/mock-store";
import { buildWhatsAppInvoiceUrl, buildWhatsAppMessage } from "@/lib/whatsapp";

const invoice = {
  number: "FAC-2026-0001",
  clientName: "Awa",
  clientPhone: "77 123 45 67",
  issueDate: "2026-12-29",
  dueDate: "2027-01-10",
  status: "sent",
  total: 1000,
  amountPaid: 0,
  remainingAmount: 1000,
} as unknown as InvoiceRecord;
const company = { name: "Boutique", currency: "XOF" } as CompanySettings;
const pdfUrl = "https://app.test/i/abc";

describe("Lien PDF d'une facture", () => {
  it("crée un jeton stable, propre à chaque facture et à la clé", () => {
    const token = createInvoiceShareToken("f1", "secret");
    expect(isInvoiceShareToken(token)).toBe(true);
    expect(createInvoiceShareToken("f1", "secret")).toBe(token);
    expect(createInvoiceShareToken("f2", "secret")).not.toBe(token);
    expect(createInvoiceShareToken("f1", "autre")).not.toBe(token);
    expect(isInvoiceShareToken("../logos/x")).toBe(false);
  });

  it("place le lien dans le message envoyé au client", () => {
    const message = buildWhatsAppMessage(invoice, company, {
      includePdfMention: true,
      pdfUrl,
    });
    expect(message).toContain(pdfUrl);
    expect(message).not.toContain("ci-joint");
    const url = new URL(buildWhatsAppInvoiceUrl(invoice, company, { pdfUrl }));
    expect(url.pathname).toBe("/221771234567");
    expect(url.searchParams.get("text")).toContain(pdfUrl);
  });

  it("annonce une pièce jointe seulement en l'absence de lien", () => {
    expect(
      buildWhatsAppMessage(invoice, company, { includePdfMention: true })
    ).toContain("ci-joint");
  });
});
