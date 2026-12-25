"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from "lucide-react";
import { updatePasswordAction, type AuthActionState } from "@/actions/auth";
import { AuthSetupBanner } from "@/components/auth/auth-setup-banner";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface ResetPasswordFormProps {
  supabaseConfigured: boolean;
  hasRecoverySession: boolean;
}

export function ResetPasswordForm({
  supabaseConfigured,
  hasRecoverySession,
}: ResetPasswordFormProps) {
  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);

  if (supabaseConfigured && !hasRecoverySession) {
    return (
      <div>
        <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#111827]">
          Code de réinitialisation requis
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B5563]">
          Pour définir un nouveau mot de passe, saisissez le code reçu par email
          (ou ouvrez le lien de réinitialisation).
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/forgot-password"
            className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#27272A]"
          >
            Recevoir un code
          </Link>
          <Link
            href="/login"
            className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13.5px] font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
          >
            Connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111827]">
          Nouveau mot de passe
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6B7280]">
          Choisissez un mot de passe sécurisé d&apos;au moins 8 caractères.
        </p>
      </div>

      {!supabaseConfigured && <AuthSetupBanner />}

      {state.status === "error" && state.message && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-[13px] text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      <form action={formAction} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="reset-password"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Nouveau mot de passe
          </label>
          <div className="relative">
            <input
              id="reset-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="8 caractères minimum"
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

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Confirmer le mot de passe
          </label>
          <input
            id="reset-confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            placeholder="Répétez le mot de passe"
            disabled={isPending}
            className="h-10.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB] sm:text-[13.5px]"
          />
          {state.fieldErrors?.confirmPassword && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">
              {state.fieldErrors.confirmPassword}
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
              Mise à jour…
            </>
          ) : (
            <>
              <KeyRound className="h-4 w-4" />
              Enregistrer et accéder à l&apos;application
            </>
          )}
        </button>
      </form>

      <p className="mt-5 border-t border-[#F3F4F6] pt-4 text-center text-[13px] text-[#6B7280]">
        <Link
          href="/dashboard"
          className="font-medium text-[#374151] underline-offset-2 hover:text-[#111827] hover:underline"
        >
          Accéder directement à l&apos;application (changer plus tard)
        </Link>
      </p>
    </div>
  );
}
