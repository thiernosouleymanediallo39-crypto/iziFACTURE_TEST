import { Suspense } from "react";
import type { Metadata } from "next";
import { InvoiceFormClient } from "@/components/invoices/invoice-form-client";

export const metadata: Metadata = { title: "Modifier la facture" };

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <InvoiceFormClient editInvoiceId={id} />
    </Suspense>
  );
}
