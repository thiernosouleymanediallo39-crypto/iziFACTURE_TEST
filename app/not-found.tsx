import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] px-4 text-center">
      <div className="w-full max-w-[420px] rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#EAECEF] bg-[#FAFAFA] text-[#374151]">
          <FileQuestion className="h-6 w-6" />
        </span>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9CA3AF]">
          Erreur 404
        </p>
        <h1 className="mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-[#111827]">
          Page introuvable
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#6B7280]">
          La ressource demandée n&apos;existe plus ou l&apos;adresse est
          incorrecte.
        </p>

        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour au tableau de bord
        </Link>
      </div>
    </div>
  );
}
