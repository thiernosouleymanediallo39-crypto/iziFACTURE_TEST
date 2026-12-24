import type { Metadata } from "next";
import { ClientDetailClient } from "@/components/clients/client-detail-client";

export const metadata: Metadata = { title: "Fiche client" };

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ClientDetailClient clientId={id} />;
}
