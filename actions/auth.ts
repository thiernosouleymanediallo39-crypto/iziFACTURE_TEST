"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_AUTHENTICATED_REDIRECT,
  LOGIN_PATH,
  sanitizeRedirectPath,
} from "@/lib/supabase/routes";
import { createClient } from "@/lib/supabase/server";
import { verifyEmailDomainCanReceiveMail } from "@/lib/validation/email-domain";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyRecoveryOtpSchema,
} from "@/lib/validation/auth";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  email?: string;
  fieldErrors?: Record<string, string>;
}

const NOT_CONFIGURED_ERROR: AuthActionState = {
  status: "error",
  message:
    "Supabase n'est pas encore configuré. Ajoutez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dans .env.local puis redémarrez le serveur.",
};

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Adresse email ou mot de passe incorrect.";
  }
  if (lower.includes("email not confirmed")) {
    return "Votre adresse email n'est pas encore confirmée. Cliquez sur le lien reçu par email.";
  }
  if (
    lower.includes("user already registered") ||
    lower.includes("already been registered")
  ) {
    return "Un compte existe déjà avec cette adresse email.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Trop de tentatives. Veuillez patienter quelques minutes avant de réessayer.";
  }
  if (lower.includes("password should be at least")) {
    return "Le mot de passe doit contenir au moins 8 caractères.";
  }
  if (lower.includes("same password") || lower.includes("different from the old")) {
    return "Le nouveau mot de passe doit être différent de l'ancien.";
  }
  if (
    lower.includes("token has expired") ||
    lower.includes("otp_expired") ||
    lower.includes("invalid otp") ||
    lower.includes("invalid token")
  ) {
    return "Code invalide ou expiré. Vérifiez les chiffres saisis ou demandez un nouveau code.";
  }
  if (
    lower.includes("context deadline exceeded") ||
    lower.includes("request_timeout") ||
    lower.includes("timeout") ||
    lower.includes("504")
  ) {
    return "Le serveur d'envoi d'emails (SMTP) configuré dans Supabase ne répond pas (timeout 504). Vérifiez le Host et le Port dans Supabase → Auth → SMTP Settings.";
  }
  if (lower.includes("error sending") || lower.includes("smtp")) {
    return "Impossible d'envoyer l'email pour le moment. Vérifiez vos identifiants SMTP dans Supabase → Auth → SMTP Settings.";
  }
  return "Une erreur d'authentification est survenue. Veuillez réessayer.";
}

async function resolveAppOrigin(): Promise<string> {
  // Privilégie l'hôte réel de la requête (évite un décalage avec NEXT_PUBLIC_APP_URL sur Vercel)
  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    headerStore.get("host")?.trim();

  if (host) {
    const proto =
      headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https");
    return `${proto}://${host}`;
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return NOT_CONFIGURED_ERROR;
  }

  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Veuillez vérifier les champs saisis.",
      fieldErrors,
    };
  }

  const nextTarget = sanitizeRedirectPath(
    String(formData.get("next") ?? ""),
    DEFAULT_AUTHENTICATED_REDIRECT
  );

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: mapSupabaseAuthError(error.message),
    };
  }

  revalidatePath("/", "layout");
  redirect(nextTarget);
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return NOT_CONFIGURED_ERROR;
  }

  const parsed = signupSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Veuillez corriger les champs indiqués.",
      fieldErrors,
    };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  const domainCheck = await verifyEmailDomainCanReceiveMail(normalizedEmail);
  if (!domainCheck.deliverable) {
    return {
      status: "error",
      message:
        domainCheck.reason ??
        "Cette adresse email ne semble pas pouvoir recevoir de courriels.",
      fieldErrors: {
        email: domainCheck.reason ?? "Adresse email invalide.",
      },
    };
  }

  const supabase = await createClient();

  const { data: checkRows } = await supabase.rpc("check_recovery_email", {
    p_email: normalizedEmail,
  });
  const existingAccount = Array.isArray(checkRows) ? checkRows[0] : checkRows;
  if (existingAccount?.account_exists) {
    return {
      status: "error",
      message:
        "Un compte existe déjà avec cette adresse email. Connectez-vous ou utilisez « Mot de passe oublié ».",
      fieldErrors: {
        email: "Cette adresse email est déjà utilisée.",
      },
    };
  }

  const origin = await resolveAppOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
        DEFAULT_AUTHENTICATED_REDIRECT
      )}`,
    },
  });

  if (error) {
    console.error(
      "[auth] signUp error:",
      error.code ?? error.status,
      error.message
    );
    return {
      status: "error",
      message: mapSupabaseAuthError(error.message),
    };
  }

  // Supabase renvoie parfois un utilisateur factice sans identité si l'email existe déjà
  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      status: "error",
      message:
        "Un compte existe déjà avec cette adresse email. Connectez-vous ou utilisez « Mot de passe oublié ».",
      fieldErrors: {
        email: "Cette adresse email est déjà utilisée.",
      },
    };
  }

  // Si la confirmation email est désactivée sur le projet Supabase, la session est immédiate.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect(DEFAULT_AUTHENTICATED_REDIRECT);
  }

  return {
    status: "success",
    message:
      "Votre compte a été créé ! Vérifiez votre boîte email et cliquez sur le lien de confirmation pour accéder à IziFacture.",
  };
}

export async function forgotPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return NOT_CONFIGURED_ERROR;
  }

  const parsed = forgotPasswordSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Veuillez saisir une adresse email valide.",
      fieldErrors,
    };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  // 1. Vérifie que le domaine de l'adresse email existe et accepte les courriels (MX)
  const domainCheck = await verifyEmailDomainCanReceiveMail(normalizedEmail);
  if (!domainCheck.deliverable) {
    return {
      status: "error",
      email: normalizedEmail,
      message:
        domainCheck.reason ??
        "Cette adresse email ne semble pas pouvoir recevoir de courriels.",
      fieldErrors: {
        email:
          domainCheck.reason ??
          "Adresse email invalide ou domaine injoignable.",
      },
    };
  }

  // 2. Vérifie que le compte existe bien dans Supabase Auth avant d'envoyer un code
  const supabase = await createClient();
  const { data: checkRows, error: checkError } = await supabase.rpc(
    "check_recovery_email",
    { p_email: normalizedEmail }
  );

  if (checkError) {
    console.error(
      "[auth] check_recovery_email error:",
      checkError.code,
      checkError.message
    );
    return {
      status: "error",
      email: normalizedEmail,
      message:
        "Impossible de vérifier votre compte pour le moment. Veuillez réessayer.",
    };
  }

  const accountStatus = Array.isArray(checkRows) ? checkRows[0] : checkRows;
  if (!accountStatus?.account_exists) {
    return {
      status: "error",
      email: normalizedEmail,
      message:
        "Aucun compte IziFacture n'est associé à cette adresse email. Vérifiez l'orthographe ou créez un compte.",
      fieldErrors: {
        email: "Aucun compte trouvé pour cette adresse email.",
      },
    };
  }

  if (!accountStatus.email_confirmed) {
    return {
      status: "error",
      email: normalizedEmail,
      message:
        "Ce compte n'a pas encore confirmé son adresse email. Cliquez d'abord sur le lien de confirmation reçu lors de votre inscription.",
      fieldErrors: {
        email: "Adresse email non confirmée.",
      },
    };
  }

  // 3. Compte vérifié et joignable : envoi du code de réinitialisation
  const origin = await resolveAppOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
      "/reset-password"
    )}`,
  });

  if (error) {
    console.error(
      "[auth] resetPasswordForEmail error:",
      error.code ?? error.status,
      error.message
    );
    return {
      status: "error",
      email: normalizedEmail,
      message: mapSupabaseAuthError(error.message),
    };
  }

  return {
    status: "success",
    email: normalizedEmail,
    message: `Un code de réinitialisation vient d'être envoyé à ${normalizedEmail}.`,
  };
}

export async function verifyRecoveryOtpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return NOT_CONFIGURED_ERROR;
  }

  const rawEmail = String(formData.get("email") ?? "").trim();
  const rawCode = String(formData.get("code") ?? "").replace(/\s+/g, "");

  const parsed = verifyRecoveryOtpSchema.safeParse({
    email: rawEmail,
    code: rawCode,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      email: rawEmail,
      message: "Veuillez vérifier votre adresse email et le code reçu.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.code,
    type: "recovery",
  });

  if (error) {
    console.error(
      "[auth] verifyRecoveryOtp error:",
      error.code ?? error.status,
      error.message
    );
    return {
      status: "error",
      email: parsed.data.email,
      message: mapSupabaseAuthError(error.message),
    };
  }

  revalidatePath("/", "layout");
  redirect("/reset-password");
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return NOT_CONFIGURED_ERROR;
  }

  const parsed = resetPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Veuillez vérifier le nouveau mot de passe.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      status: "error",
      message:
        "Votre lien de réinitialisation a expiré ou est invalide. Demandez un nouveau lien.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: mapSupabaseAuthError(error.message),
    };
  }

  // Déconnecte la session temporaire de récupération afin que l'utilisateur
  // se reconnecte proprement avec son nouveau mot de passe.
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect(`${LOGIN_PATH}?reset=success`);
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
  }
  revalidatePath("/", "layout");
  redirect(LOGIN_PATH);
}
