export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

/**
 * Lit la configuration Supabase publique (navigateur et serveur).
 * Privilégie NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (nouveau format Supabase)
 * avec repli sur NEXT_PUBLIC_SUPABASE_ANON_KEY pour compatibilité ascendante.
 * Ne lit JAMAIS la clé secrète / service_role.
 */
export function getSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !publishableKey) {
    return null;
  }

  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

export function requireSupabaseEnv(): SupabaseEnv {
  const env = getSupabaseEnv();
  if (!env) {
    throw new Error(
      "Supabase n'est pas configuré. Définissez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY dans .env.local."
    );
  }
  return env;
}
