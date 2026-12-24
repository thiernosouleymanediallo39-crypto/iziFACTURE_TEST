import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_AUTHENTICATED_REDIRECT,
  sanitizeRedirectPath,
} from "@/lib/supabase/routes";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES: ReadonlySet<string> = new Set([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
};

/**
 * Route Handler pour les modèles d'emails Supabase utilisant `token_hash` + `type`
 * (ex. `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const defaultNext =
    type === "recovery" ? "/reset-password" : DEFAULT_AUTHENTICATED_REDIRECT;
  const next = sanitizeRedirectPath(searchParams.get("next"), defaultNext);

  const redirectTo = request.nextUrl.clone();

  if (
    !isSupabaseConfigured() ||
    !tokenHash ||
    !type ||
    !ALLOWED_OTP_TYPES.has(type)
  ) {
    redirectTo.pathname = "/auth/auth-error";
    redirectTo.search = "?reason=invalid_link";
    return NextResponse.redirect(redirectTo, { headers: NO_STORE_HEADERS });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    type: type as EmailOtpType,
    token_hash: tokenHash,
  });

  if (error) {
    redirectTo.pathname = "/auth/auth-error";
    redirectTo.search = "?reason=expired_link";
    return NextResponse.redirect(redirectTo, { headers: NO_STORE_HEADERS });
  }

  return NextResponse.redirect(new URL(next, request.url), {
    headers: NO_STORE_HEADERS,
  });
}
