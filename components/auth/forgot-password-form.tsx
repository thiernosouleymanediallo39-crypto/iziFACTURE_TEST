"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";
import { forgotPasswordAction, type AuthActionState } from "@/actions/auth";
import { AuthSetupBanner } from "@/components/auth/auth-setup-banner";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface ForgotPasswordFormProps {
  supabaseConfigured: boolean;
}

export function ForgotPasswordForm({
  supabaseConfigured,
}: ForgotPasswordFormProps) {
  const [state, formAction, isPending] = useActionState(
    forgotPasswordAction,
    INITIAL_STATE
  );

  if (state.status === "success") {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F7ED] text-[#15803D]">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#111827]">
          Email envoyé
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B5563]">
          {state.message}
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#27272A]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111827]">
          Mot de passe oublié
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6B7280]">
          Saisissez votre adresse email pour recevoir un lien de
          réinitialisation.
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
            htmlFor="forgot-email"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Adresse email
          </label>
          <input
            id="forgot-email"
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

        <button
          type="submit"
          disabled={isPending || !supabaseConfigured}
          className="mt-2 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Envoi en cours…
            </>
          ) : (
            <>
              <Mail className="h-4 w-4" />
              Envoyer le lien
            </>
          )}
        </button>
      </form>

      <p className="mt-6 border-t border-[#F3F4F6] pt-5 text-center text-[13px] text-[#6B7280]">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[#111827] underline-offset-2 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Retour à la connexion
        </Link>
      </p>
    </div>
  );
}
