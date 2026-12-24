import { Suspense } from "react";
import type { Metadata } from "next";
import { InvoiceFormClient } from "@/components/invoices/invoice-form-client";

export const metadata: Metadata = { title: "Créer une facture" };

export default function NewInvoicePage() {
  return (
    <Suspense fallback={null}>
      <InvoiceFormClient />
    </Suspense>
  );
}
