import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Réinitialiser le mot de passe",
};

export default async function ResetPasswordPage() {
  const configured = isSupabaseConfigured();
  const user = configured ? await getAuthenticatedUser() : null;

  return (
    <ResetPasswordForm
      supabaseConfigured={configured}
      hasRecoverySession={user !== null}
    />
  );
}
