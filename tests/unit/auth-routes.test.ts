import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUTHENTICATED_REDIRECT,
  getUserInitials,
  isGuestOnlyAuthPath,
  isProtectedPath,
  isPublicPath,
  sanitizeRedirectPath,
} from "@/lib/supabase/routes";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyRecoveryOtpSchema,
} from "@/lib/validation/auth";

describe("Classification des routes Supabase Auth", () => {
  it("protège toutes les routes applicatives et leurs sous-routes", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
    expect(isProtectedPath("/invoices")).toBe(true);
    expect(isProtectedPath("/invoices/new")).toBe(true);
    expect(isProtectedPath("/invoices/inv-1/edit")).toBe(true);
    expect(isProtectedPath("/clients")).toBe(true);
    expect(isProtectedPath("/clients/cli-1")).toBe(true);
    expect(isProtectedPath("/products")).toBe(true);
    expect(isProtectedPath("/credits")).toBe(true);
    expect(isProtectedPath("/settings")).toBe(true);
    expect(isProtectedPath("/help")).toBe(true);
    expect(isProtectedPath("/onboarding")).toBe(true);
  });

  it("laisse accessibles les routes d'auth et publiques", () => {
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/signup")).toBe(false);
    expect(isProtectedPath("/forgot-password")).toBe(false);
    expect(isProtectedPath("/reset-password")).toBe(false);
    expect(isProtectedPath("/auth/callback")).toBe(false);
    expect(isProtectedPath("/auth/confirm")).toBe(false);
    expect(isProtectedPath("/i/123e4567-e89b-12d3-a456-426614174000")).toBe(
      false
    );

    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/auth/confirm")).toBe(true);
    expect(isPublicPath("/i/abc-token")).toBe(true);
    expect(isPublicPath("/dashboard")).toBe(false);
  });

  it("distingue les pages réservées aux visiteurs des pages de récupération", () => {
    // Accueil public : un utilisateur connecté est renvoyé vers son tableau de bord
    expect(isGuestOnlyAuthPath("/")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isGuestOnlyAuthPath("/login")).toBe(true);
    expect(isGuestOnlyAuthPath("/signup")).toBe(true);
    expect(isGuestOnlyAuthPath("/forgot-password")).toBe(true);
    // /reset-password nécessite une session de récupération active
    expect(isGuestOnlyAuthPath("/reset-password")).toBe(false);
    expect(isGuestOnlyAuthPath("/dashboard")).toBe(false);
  });
});

describe("Protection Open Redirect (sanitizeRedirectPath)", () => {
  it("autorise les chemins internes valides avec paramètres", () => {
    expect(sanitizeRedirectPath("/invoices/new")).toBe("/invoices/new");
    expect(sanitizeRedirectPath("/clients?q=diop")).toBe("/clients?q=diop");
    expect(sanitizeRedirectPath("/settings")).toBe("/settings");
  });

  it("rejette les URLs externes, schémas relatifs et boucles d'auth", () => {
    expect(sanitizeRedirectPath("//evil.com")).toBe(
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    expect(sanitizeRedirectPath("https://evil.com/phish")).toBe(
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    expect(sanitizeRedirectPath("/\\evil.com")).toBe(
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    expect(sanitizeRedirectPath("/login")).toBe(DEFAULT_AUTHENTICATED_REDIRECT);
    expect(sanitizeRedirectPath("/signup")).toBe(
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    expect(sanitizeRedirectPath("/auth/callback?code=abc")).toBe(
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    expect(sanitizeRedirectPath("/dashboard\r\nSet-Cookie: a=b")).toBe(
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    expect(sanitizeRedirectPath(null)).toBe(DEFAULT_AUTHENTICATED_REDIRECT);
  });
});

describe("Initiales utilisateur", () => {
  it("calcule les initiales depuis le nom complet ou l'email", () => {
    expect(getUserInitials("Koto Thierno", "koto@izifacture.sn")).toBe("KT");
    expect(getUserInitials("Awa", "awa@izifacture.sn")).toBe("AW");
    expect(getUserInitials("", "moussa@izifacture.sn")).toBe("MO");
  });
});

describe("Validation Zod des formulaires d'authentification", () => {
  it("valide le formulaire de connexion", () => {
    expect(
      loginSchema.safeParse({
        email: "koto@izifacture.sn",
        password: "secretpassword",
      }).success
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: "email-invalide",
        password: "",
      }).success
    ).toBe(false);
  });

  it("valide le formulaire d'inscription et la correspondance des mots de passe", () => {
    expect(
      signupSchema.safeParse({
        fullName: "Koto Thierno",
        email: "koto@izifacture.sn",
        password: "Password123!",
        confirmPassword: "Password123!",
      }).success
    ).toBe(true);

    expect(
      signupSchema.safeParse({
        fullName: "Koto Thierno",
        email: "koto@izifacture.sn",
        password: "short",
        confirmPassword: "short",
      }).success
    ).toBe(false);

    expect(
      signupSchema.safeParse({
        fullName: "Koto Thierno",
        email: "koto@izifacture.sn",
        password: "Password123!",
        confirmPassword: "DifferentPassword!",
      }).success
    ).toBe(false);
  });

  it("valide les schémas de récupération et réinitialisation de mot de passe", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "koto@izifacture.sn" }).success
    ).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "invalide" }).success).toBe(
      false
    );

    expect(
      resetPasswordSchema.safeParse({
        password: "NewPassword123!",
        confirmPassword: "NewPassword123!",
      }).success
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: "NewPassword123!",
        confirmPassword: "Mismatch123!",
      }).success
    ).toBe(false);

    expect(
      verifyRecoveryOtpSchema.safeParse({
        email: "koto@izifacture.sn",
        code: "123456",
      }).success
    ).toBe(true);

    expect(
      verifyRecoveryOtpSchema.safeParse({
        email: "koto@izifacture.sn",
        code: "12345678",
      }).success
    ).toBe(true);

    expect(
      verifyRecoveryOtpSchema.safeParse({
        email: "koto@izifacture.sn",
        code: "12ab56",
      }).success
    ).toBe(false);
  });
});
