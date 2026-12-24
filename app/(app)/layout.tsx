import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { loadWorkspaceData } from "@/lib/data/workspace";
import { LOGIN_PATH } from "@/lib/supabase/routes";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Défense en profondeur : vérifie l'identité auprès de Supabase Auth via getUser()
  // (en complément de la vérification JWT rapide effectuée par proxy.ts).
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(LOGIN_PATH);
  }

  const workspaceData = await loadWorkspaceData();

  return (
    <AppShell user={user} initialData={workspaceData}>
      {children}
    </AppShell>
  );
}
