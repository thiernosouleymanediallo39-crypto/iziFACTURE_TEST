import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseEnv, requireSupabaseEnv } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";
import { getUserInitials, type AuthUserSummary } from "@/lib/supabase/routes";

/**
 * Client Supabase côté serveur (Server Components, Server Actions, Route Handlers).
 */
export async function createClient() {
  const { url, publishableKey } = requireSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, _headers) {
        void _headers;
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Appelé depuis un Server Component en lecture seule :
          // le rafraîchissement des cookies est assuré par proxy.ts.
        }
      },
    },
  });
}

/**
 * Vérifie l'utilisateur courant auprès du serveur Supabase Auth via getUser()
 * (ne fait jamais confiance à getSession() côté serveur).
 * Retourne null si aucune session valide n'existe ou si Supabase n'est pas configuré.
 */
export async function getAuthenticatedUser(): Promise<AuthUserSummary | null> {
  if (!getSupabaseEnv()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const email = user.email ?? "";
  // user_metadata sert uniquement à l'affichage du nom dans l'UI,
  // jamais pour des contrôles d'autorisation ou des règles RLS.
  const rawName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";
  const fullName = rawName || email.split("@")[0] || "Utilisateur";

  return {
    id: user.id,
    email,
    fullName,
    initials: getUserInitials(fullName, email),
  };
}
