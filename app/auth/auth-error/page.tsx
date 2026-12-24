import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/logo";

export const metadata = {
  title: "Lien d'authentification invalide",
};

const ERROR_COPY: Record<string, { title: string; description: string }> = {
  expired_link: {
    title: "Lien expiré",
    description:
      "Ce lien de confirmation ou de réinitialisation a expiré ou a déjà été utilisé. Demandez un nouveau lien pour continuer.",
  },
  exchange_failed: {
    title: "Impossible de valider la session",
    description:
      "Le code d'authentification est invalide ou a expiré. Veuillez relancer la connexion ou demander un nouveau lien.",
  },
  provider_error: {
    title: "Authentification interrompue",
    description:
      "La connexion n'a pas pu aboutir. Veuillez réessayer depuis la page de connexion.",
  },
  missing_code: {
    title: "Lien incomplet",
    description:
      "Aucun code de vérification n'a été trouvé dans ce lien. Ouvrez le lien complet reçu par email ou demandez-en un nouveau.",
  },
  invalid_link: {
    title: "Lien invalide",
    description:
      "Ce lien de vérification n'est pas valide. Demandez un nouveau lien pour continuer.",
  },
};

const DEFAULT_ERROR_COPY = {
  title: "Lien expiré ou invalide",
  description:
    "Ce lien de confirmation ou de réinitialisation a déjà été utilisé ou a expiré. Demandez un nouveau lien pour continuer.",
};

interface AuthErrorPageProps {
  searchParams: Promise<{ reason?: string | string[] }>;
}

export default async function AuthErrorPage({
  searchParams,
}: AuthErrorPageProps) {
  const params = await searchParams;
  const reason = Array.isArray(params.reason) ? params.reason[0] : params.reason;
  const copy = (reason && ERROR_COPY[reason]) || DEFAULT_ERROR_COPY;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-7 flex justify-center">
          <Link href="/login">
            <BrandLogo />
          </Link>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#111827]">
            {copy.title}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B5563]">
            {copy.description}
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#27272A]"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour à la connexion
            </Link>
            <Link
              href="/forgot-password"
              className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13.5px] font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
            >
              Nouveau lien
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
