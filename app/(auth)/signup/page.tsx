import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Créer un compte",
};

export default function SignupPage() {
  return <SignupForm supabaseConfigured={isSupabaseConfigured()} />;
}
