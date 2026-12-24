import type { Metadata } from "next";
import { InvoiceDetailClient } from "@/components/invoices/invoice-detail-client";

export const metadata: Metadata = { title: "Détail facture" };

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvoiceDetailClient invoiceId={id} />;
}
