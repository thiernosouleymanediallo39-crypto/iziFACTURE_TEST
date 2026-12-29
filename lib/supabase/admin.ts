import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Client Supabase avec la clé secrète : CONTOURNE la RLS.
 * Réservé aux achats de crédits (table en lecture seule pour les utilisateurs).
 * Retourne null si SUPABASE_SECRET_KEY n'est pas configurée.
 */
export function createAdminClient() {
  const env = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!env || !secretKey) return null;

  return createClient<Database>(env.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;
