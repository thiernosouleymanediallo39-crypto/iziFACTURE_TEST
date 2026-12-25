"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  UserPlus,
} from "lucide-react";
import { signUpAction, type AuthActionState } from "@/actions/auth";
import { AuthSetupBanner } from "@/components/auth/auth-setup-banner";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface SignupFormProps {
  supabaseConfigured: boolean;
}

export function SignupForm({ supabaseConfigured }: SignupFormProps) {
  const [state, formAction, isPending] = useActionState(
    signUpAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);

  if (state.status === "success") {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F7ED] text-[#15803D]">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#111827]">
          Vérifiez votre boîte mail
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B5563]">
          {state.message}
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#27272A]"
        >
          Aller à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111827]">
          Créer un compte
        </h1>
        <p className="mt-1 text-[13.5px] text-[#6B7280]">
          Démarrez votre facturation en FCFA en moins de 2 minutes.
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

      <GoogleAuthButton disabled={!supabaseConfigured || isPending} />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-[#E5E7EB]" />
        <span className="text-[12px] font-medium text-[#9CA3AF]">
          ou avec votre email
        </span>
        <span className="h-px flex-1 bg-[#E5E7EB]" />
      </div>

      <form action={formAction} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="signup-name"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Nom complet
          </label>
          <input
            id="signup-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            placeholder="Ex. Koto Thierno"
            disabled={isPending}
            className="h-10.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB] sm:text-[13.5px]"
          />
          {state.fieldErrors?.fullName && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">
              {state.fieldErrors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Adresse email professionnelle
          </label>
          <input
            id="signup-email"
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
          <label
            htmlFor="signup-password"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Mot de passe
          </label>
          <div className="relative">
            <input
              id="signup-password"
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
            htmlFor="signup-confirm-password"
            className="mb-1.5 block text-[13px] font-medium text-[#374151]"
          >
            Confirmer le mot de passe
          </label>
          <input
            id="signup-confirm-password"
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
              Création du compte…
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Créer mon compte
            </>
          )}
        </button>
      </form>

      <p className="mt-6 border-t border-[#F3F4F6] pt-5 text-center text-[13px] text-[#6B7280]">
        Déjà un compte ?{" "}
        <Link
          href="/login"
          className="font-medium text-[#111827] underline-offset-2 hover:underline"
        >
          Se connecter
        </Link>
      </p>
    </div>
  );
}
