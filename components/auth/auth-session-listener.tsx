"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LOGIN_PATH } from "@/lib/supabase/routes";

/**
 * Synchronise l'état de session côté navigateur (ex. déconnexion effectuée
 * dans un autre onglet) afin de rediriger immédiatement hors des pages protégées.
 */
export function AuthSessionListener() {
  const router = useRouter();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.replace(LOGIN_PATH);
        router.refresh();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return null;
}
