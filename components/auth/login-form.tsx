"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
} from "lucide-react";
import { signInAction, type AuthActionState } from "@/actions/auth";
import { AuthSetupBanner } from "@/components/auth/auth-setup-banner";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { sanitizeRedirectPath } from "@/lib/supabase/routes";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface LoginFormProps {
  supabaseConfigured: boolean;
}

export function LoginForm({ supabaseConfigured }: LoginFormProps) {
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));
  const passwordResetSuccess = searchParams.get("reset") === "success";
  const [state, formAction, isPending] = useActionState(
    signInAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111827]">
          Connexion
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6B7280]">
          Accédez à votre espace de facturation IziFacture.
        </p>
      </div>

      {!supabaseConfigured && <AuthSetupBanner />}

      {passwordResetSuccess && state.status !== "error" && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-3 text-[13px] text-[#166534]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Votre mot de passe a été réinitialisé avec succès. Connectez-vous
            avec votre nouveau mot de passe.
          </span>
        </div>
      )}

      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-[13px] text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      <GoogleAuthButton
        disabled={!supabaseConfigured || isPending}
        nextPath={nextPath}
      />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-[#E5E7EB]" />
        <span className="text-[12px] font-medium text-[#9CA3AF]">
          ou par email
        </span>
        <span className="h-px flex-1 bg-[#E5E7EB]" />
      </div>

      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={nextPath} />

        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Adresse email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="vous@entreprise.sn"
            disabled={isPending}
            className="h-10.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB] sm:text-[13.5px]"
          />
          {state.fieldErrors?.email && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">
              {state.fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-[13px] font-medium text-[#374151]"
            >
              Mot de passe
            </label>
            <Link
              href="/forgot-password"
              className="text-[12.5px] font-medium text-[#4B5563] underline-offset-2 transition-colors hover:text-[#111827] hover:underline"
            >
              Mot de passe oublié ?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="••••••••"
              disabled={isPending}
              className="h-10.5 w-full rounded-lg border border-[#E5E7EB] bg-white pl-3 pr-10 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB] sm:text-[13.5px]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword
                  ? "Masquer le mot de passe"
                  : "Afficher le mot de passe"
              }
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {state.fieldErrors?.password && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">
              {state.fieldErrors.password}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending || !supabaseConfigured}
          className="mt-2 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Connexion en cours…
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              Se connecter
            </>
          )}
        </button>
      </form>

      <p className="mt-6 border-t border-[#F3F4F6] pt-5 text-center text-[13px] text-[#6B7280]">
        Pas encore de compte ?{" "}
        <Link
          href="/signup"
          className="font-medium text-[#111827] underline-offset-2 hover:underline"
        >
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
