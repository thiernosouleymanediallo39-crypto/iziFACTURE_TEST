import type { Metadata } from "next";
import { InvoicesListClient } from "@/components/invoices/invoices-list-client";

export const metadata: Metadata = { title: "Factures" };

export default function InvoicesPage() {
  return <InvoicesListClient />;
}
