import type { Metadata } from "next";
import { ProductsPageClient } from "@/components/products/products-client";

export const metadata: Metadata = { title: "Produits & Prestations" };

export default function ProductsPage() {
  return <ProductsPageClient />;
}
