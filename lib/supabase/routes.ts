export const DEFAULT_AUTHENTICATED_REDIRECT = "/dashboard";
export const LOGIN_PATH = "/login";

/**
 * Préfixes des routes applicatives protégées nécessitant une session authentifiée.
 */
export const PROTECTED_ROUTE_PREFIXES = [
  "/dashboard",
  "/invoices",
  "/clients",
  "/products",
  "/credits",
  "/settings",
  "/help",
  "/onboarding",
] as const;

/**
 * Page d'accueil publique et routes d'authentification dont on redirige les
 * utilisateurs déjà connectés.
 * Note : /reset-password n'y figure pas car l'utilisateur dispose déjà d'une session
 * temporaire de récupération lorsqu'il définit son nouveau mot de passe.
 */
export const GUEST_ONLY_AUTH_ROUTES = [
  "/",
  "/login",
  "/signup",
  "/forgot-password",
] as const;

/**
 * Routes publiques accessibles sans session.
 */
export const PUBLIC_ROUTE_PREFIXES = [
  "/auth",
  "/i/",
] as const;

function normalizePathname(pathname: string): string {
  if (!pathname) return "/";
  const cleaned = pathname.split("?")[0]?.split("#")[0] ?? "/";
  if (cleaned.length > 1 && cleaned.endsWith("/")) {
    return cleaned.slice(0, -1);
  }
  return cleaned;
}

export function isProtectedPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function isGuestOnlyAuthPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return GUEST_ONLY_AUTH_ROUTES.some(
    (route) => normalized === route || normalized.startsWith(`${route}/`)
  );
}

export function isPublicPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return PUBLIC_ROUTE_PREFIXES.some((prefix) =>
    prefix.endsWith("/")
      ? normalized.startsWith(prefix)
      : normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

/**
 * Valide un chemin de redirection interne (`next`) afin d'empêcher les attaques
 * d'Open Redirect (ex. `//evil.com`, `https://evil.com`, `/\evil.com`) et les
 * boucles de redirection vers les pages d'auth.
 */
export function sanitizeRedirectPath(
  next: string | null | undefined,
  fallback: string = DEFAULT_AUTHENTICATED_REDIRECT
): string {
  if (!next) return fallback;
  const trimmed = next.trim();

  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }

  // Évite les boucles vers /login, /signup ou /auth/*
  if (isGuestOnlyAuthPath(trimmed) || trimmed.startsWith("/auth/")) {
    return fallback;
  }

  return trimmed;
}

export interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
  initials: string;
}

/**
 * Calcule des initiales propres (2 caractères max) à partir du nom ou de l'email.
 */
export function getUserInitials(fullName: string, email: string): string {
  const cleaned = fullName.trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }

  const localPart = email.split("@")[0]?.replace(/[^a-zA-Z0-9]/g, "") ?? "";
  if (localPart.length >= 2) {
    return localPart.slice(0, 2).toUpperCase();
  }
  return "IF";
}
