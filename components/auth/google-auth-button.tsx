"use client";

import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DEFAULT_AUTHENTICATED_REDIRECT } from "@/lib/supabase/routes";

interface GoogleAuthButtonProps {
  disabled?: boolean;
  nextPath?: string;
  label?: string;
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4.5 w-4.5 shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.76H1.4v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.39 14.34a7.21 7.21 0 0 1 0-4.68V6.57H1.4a12 12 0 0 0 0 10.86l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.57l3.99 3.09A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  disabled = false,
  nextPath = DEFAULT_AUTHENTICATED_REDIRECT,
  label = "Continuer avec Google",
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (loading || disabled) return;
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath
      )}`;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (oauthError) {
        const lower = oauthError.message.toLowerCase();
        if (lower.includes("not enabled") || lower.includes("unsupported")) {
          setError(
            "La connexion Google n'est pas encore activée dans Supabase (Authentification → Connexion / Fournisseurs → Google)."
          );
        } else {
          setError(
            "Impossible de lancer la connexion Google. Veuillez réessayer."
          );
        }
        setLoading(false);
      }
    } catch {
      setError("Impossible de lancer la connexion Google. Veuillez réessayer.");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={disabled || loading}
        className="inline-flex h-10.5 w-full items-center justify-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13.5px] font-medium text-[#111827] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-all duration-150 hover:bg-[#F9FAFB] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-[#4B5563]" />
            Redirection vers Google…
          </>
        ) : (
          <>
            <GoogleIcon />
            {label}
          </>
        )}
      </button>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12.5px] text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
