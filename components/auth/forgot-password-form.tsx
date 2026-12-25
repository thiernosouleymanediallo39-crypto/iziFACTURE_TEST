"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  RotateCw,
} from "lucide-react";
import {
  forgotPasswordAction,
  verifyRecoveryOtpAction,
  type AuthActionState,
} from "@/actions/auth";
import { AuthSetupBanner } from "@/components/auth/auth-setup-banner";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

const INITIAL_STATE: AuthActionState = { status: "idle" };
const RESEND_COOLDOWN_SECONDS = 60;

interface ForgotPasswordFormProps {
  supabaseConfigured: boolean;
}

export function ForgotPasswordForm({
  supabaseConfigured,
}: ForgotPasswordFormProps) {
  const [sendState, sendAction, isSending] = useActionState(
    forgotPasswordAction,
    INITIAL_STATE
  );
  const [verifyState, verifyAction, isVerifying] = useActionState(
    verifyRecoveryOtpAction,
    INITIAL_STATE
  );

  const [manualStep, setManualStep] = useState<"email" | "code" | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [prevSendState, setPrevSendState] = useState(sendState);

  if (sendState !== prevSendState) {
    setPrevSendState(sendState);
    if (sendState.email) {
      setEmailInput(sendState.email);
    }
    if (sendState.status === "success") {
      setManualStep("code");
      setCooldown(RESEND_COOLDOWN_SECONDS);
    }
  }

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const activeStep: "email" | "code" =
    manualStep ?? (sendState.status === "success" ? "code" : "email");

  if (activeStep === "code") {
    return (
      <div>
        <div className="mb-5">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7ED] text-[#15803D]">
            <KeyRound className="h-5 w-5" />
          </div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111827]">
            Entrez le code reçu
          </h1>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[#6B7280]">
            Saisissez le code à chiffres envoyé à{" "}
            <span className="font-medium text-[#111827]">
              {emailInput || "votre adresse email"}
            </span>{" "}
            pour définir un nouveau mot de passe.
          </p>
        </div>

        {sendState.status === "success" && sendState.message && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-3 text-[12.5px] text-[#166534]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {sendState.message} Pensez à vérifier vos spams / courriers
              indésirables.
            </span>
          </div>
        )}

        {sendState.status === "error" && sendState.message && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-[13px] text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{sendState.message}</span>
          </div>
        )}

        {verifyState.status === "error" && verifyState.message && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-[13px] text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{verifyState.message}</span>
          </div>
        )}

        <form action={verifyAction} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="otp-email"
              className="mb-1.5 block text-[13px] font-medium text-[#374151]"
            >
              Adresse email du compte
            </label>
            <input
              id="otp-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="vous@entreprise.sn"
              disabled={isVerifying}
              className="h-10.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB] sm:text-[13.5px]"
            />
            {verifyState.fieldErrors?.email && (
              <p className="mt-1 text-[12px] text-[#B91C1C]">
                {verifyState.fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="otp-code"
              className="mb-1.5 block text-[13px] font-medium text-[#374151]"
            >
              Code de réinitialisation
            </label>
            <input
              id="otp-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              required
              value={codeInput}
              onChange={(e) =>
                setCodeInput(e.target.value.replace(/\D/g, "").slice(0, 8))
              }
              placeholder="123456"
              disabled={isVerifying}
              className="h-11 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-center font-mono text-[20px] font-semibold tracking-[0.28em] text-[#111827] placeholder:tracking-[0.2em] placeholder:text-[#D1D5DB] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB]"
            />
            {verifyState.fieldErrors?.code && (
              <p className="mt-1 text-[12px] text-[#B91C1C]">
                {verifyState.fieldErrors.code}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isVerifying || !supabaseConfigured}
            className="mt-1 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Vérification du code…
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Vérifier le code
              </>
            )}
          </button>
        </form>

        <div className="mt-5 flex flex-col gap-2.5 border-t border-[#F3F4F6] pt-4 text-center">
          <form action={sendAction}>
            <input type="hidden" name="email" value={emailInput} />
            <button
              type="submit"
              disabled={isSending || cooldown > 0 || !emailInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#111827] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-[#9CA3AF] cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {isSending
                ? "Renvoi en cours…"
                : cooldown > 0
                  ? `Renvoyer un code dans ${cooldown}s`
                  : "Renvoyer un nouveau code"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setManualStep("email")}
            className="text-[12.5px] text-[#6B7280] underline-offset-2 hover:text-[#111827] hover:underline cursor-pointer"
          >
            Modifier l&apos;adresse email
          </button>
        </div>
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
          Saisissez votre adresse email pour recevoir un code de
          réinitialisation.
        </p>
      </div>

      {!supabaseConfigured && <AuthSetupBanner />}

      {sendState.status === "error" && sendState.message && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-[13px] text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{sendState.message}</span>
        </div>
      )}

      <GoogleAuthButton
        disabled={!supabaseConfigured || isSending}
        label="Se reconnecter en 1 clic avec Google"
      />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-[#E5E7EB]" />
        <span className="text-[12px] font-medium text-[#9CA3AF]">
          ou recevoir un code par email
        </span>
        <span className="h-px flex-1 bg-[#E5E7EB]" />
      </div>

      <form action={sendAction} className="space-y-4" noValidate>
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
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="vous@entreprise.sn"
            disabled={isSending}
            className="h-10.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827] focus:outline-none disabled:bg-[#F9FAFB] sm:text-[13.5px]"
          />
          {sendState.fieldErrors?.email && (
            <p className="mt-1 text-[12px] text-[#B91C1C]">
              {sendState.fieldErrors.email}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSending || !supabaseConfigured}
          className="mt-2 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isSending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Envoi du code…
            </>
          ) : (
            <>
              <Mail className="h-4 w-4" />
              Envoyer le code
            </>
          )}
        </button>
      </form>

      <div className="mt-5 flex flex-col items-center gap-3 border-t border-[#F3F4F6] pt-5 text-center text-[13px] text-[#6B7280]">
        <button
          type="button"
          onClick={() => setManualStep("code")}
          className="font-medium text-[#374151] underline-offset-2 hover:text-[#111827] hover:underline cursor-pointer"
        >
          J&apos;ai déjà reçu un code
        </button>

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[#111827] underline-offset-2 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Retour à la connexion
        </Link>
      </div>
    </div>
  );
}
