import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Connexion",
};

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-2">
          <div className="skeleton-shimmer h-6 w-32 rounded-md" />
          <div className="skeleton-shimmer h-10.5 w-full rounded-lg" />
          <div className="skeleton-shimmer h-10.5 w-full rounded-lg" />
          <div className="skeleton-shimmer h-10.5 w-full rounded-lg" />
        </div>
      }
    >
      <LoginForm supabaseConfigured={configured} />
    </Suspense>
  );
}
