import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_AUTHENTICATED_REDIRECT,
  sanitizeRedirectPath,
} from "@/lib/supabase/routes";
import { createClient } from "@/lib/supabase/server";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
};

/**
 * Route Handler PKCE : échange le `code` retourné par Supabase Auth
 * (confirmation email, réinitialisation mot de passe, OAuth, magic link)
 * contre une session enregistrée dans les cookies HTTP.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const authError = searchParams.get("error");
  const next = sanitizeRedirectPath(
    searchParams.get("next"),
    DEFAULT_AUTHENTICATED_REDIRECT
  );

  if (authError || !isSupabaseConfigured() || !code) {
    return NextResponse.redirect(
      `${origin}/auth/auth-error?reason=${authError ? "provider_error" : "missing_code"}`,
      { headers: NO_STORE_HEADERS }
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      `${origin}/auth/auth-error?reason=exchange_failed`,
      { headers: NO_STORE_HEADERS }
    );
  }

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const isLocalEnv = process.env.NODE_ENV === "development";

  if (isLocalEnv) {
    return NextResponse.redirect(`${origin}${next}`, {
      headers: NO_STORE_HEADERS,
    });
  }
  if (forwardedHost) {
    return NextResponse.redirect(`https://${forwardedHost}${next}`, {
      headers: NO_STORE_HEADERS,
    });
  }
  return NextResponse.redirect(`${origin}${next}`, {
    headers: NO_STORE_HEADERS,
  });
}
