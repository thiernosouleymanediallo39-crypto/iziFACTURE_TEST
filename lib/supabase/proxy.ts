import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/config";
import {
  DEFAULT_AUTHENTICATED_REDIRECT,
  LOGIN_PATH,
  isGuestOnlyAuthPath,
  isProtectedPath,
  sanitizeRedirectPath,
} from "@/lib/supabase/routes";

const NO_STORE_CACHE_CONTROL =
  "private, no-cache, no-store, must-revalidate, max-age=0";

function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  // Empêche tout CDN ou reverse proxy de mettre en cache une redirection auth
  // susceptible de transporter des cookies de session rafraîchis.
  for (const headerName of ["cache-control", "expires", "pragma"] as const) {
    const value = sourceResponse.headers.get(headerName);
    if (value) {
      redirectResponse.headers.set(headerName, value);
    }
  }
  if (!redirectResponse.headers.has("cache-control")) {
    redirectResponse.headers.set("Cache-Control", NO_STORE_CACHE_CONTROL);
  }

  return redirectResponse;
}

/**
 * Rafraîchit la session Supabase Auth dans Next.js 16 Proxy (`proxy.ts`)
 * via `getClaims()` (vérification cryptographique JWT + rotation automatique)
 * et protège les routes applicatives.
 */
export async function updateSession(
  request: NextRequest
): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const env = getSupabaseEnv();

  // Mode fail-closed : si Supabase n'est pas encore configuré dans .env.local,
  // on redirige les routes protégées vers /login où s'affiche le guide de configuration.
  if (!env) {
    if (isProtectedPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = LOGIN_PATH;
      loginUrl.search = "";
      const response = NextResponse.redirect(loginUrl);
      response.headers.set("Cache-Control", NO_STORE_CACHE_CONTROL);
      return response;
    }
    return NextResponse.next({ request });
  }

  type CookieToSet = {
    name: string;
    value: string;
    options?: Parameters<typeof supabaseResponse.cookies.set>[2];
  };

  let supabaseResponse = NextResponse.next({
    request,
  });
  const pendingCookies = new Map<string, CookieToSet>();
  const pendingHeaders = new Map<string, string>();

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          pendingCookies.set(name, { name, value, options });
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        pendingCookies.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        // @supabase/ssr >= 0.10 passe Cache-Control / Expires / Pragma lors de la
        // première écriture de cookie ; on les conserve si setAll est appelé plusieurs fois.
        Object.entries(headers ?? {}).forEach(([key, value]) => {
          pendingHeaders.set(key, value);
        });
        pendingHeaders.forEach((value, key) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // IMPORTANT : n'exécuter aucun code entre createServerClient et getClaims()
  // afin d'éviter toute déconnexion aléatoire liée à la rotation des cookies.
  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && Boolean(data?.claims?.sub);

  if (!isAuthenticated && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = LOGIN_PATH;
    loginUrl.search = "";

    const requestedPath = `${pathname}${search}`;
    if (requestedPath !== DEFAULT_AUTHENTICATED_REDIRECT) {
      loginUrl.searchParams.set("next", sanitizeRedirectPath(requestedPath));
    }

    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  if (isAuthenticated && isGuestOnlyAuthPath(pathname)) {
    const nextParam = sanitizeRedirectPath(
      request.nextUrl.searchParams.get("next"),
      DEFAULT_AUTHENTICATED_REDIRECT
    );
    const targetUrl = new URL(nextParam, request.url);
    return redirectWithCookies(targetUrl, supabaseResponse);
  }

  return supabaseResponse;
}
