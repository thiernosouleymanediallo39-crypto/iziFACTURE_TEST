import type { Metadata } from "next";
import { SettingsClient } from "@/components/settings/settings-client";

export const metadata: Metadata = { title: "Paramètres" };

export default function SettingsPage() {
  return <SettingsClient />;
}
