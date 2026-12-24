import type { Metadata } from "next";
import { HelpPageClient } from "@/components/help/help-client";

export const metadata: Metadata = {
  title: "Aide et Support",
};

export default function HelpPage() {
  return <HelpPageClient />;
}
