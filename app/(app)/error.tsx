"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-[440px] rounded-2xl border border-[#E5E7EB] bg-white p-7 text-center shadow-[0_8px_30px_rgba(17,24,39,0.06)]">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FDECEC] text-[#C81E1E]">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-[18px] font-semibold text-[#111827]">
          Une erreur inattendue est survenue
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B7280]">
          Vos données locales sont en sécurité. Vous pouvez réessayer ou revenir
          au tableau de bord.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.98] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réessayer
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13px] font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB]"
          >
            Tableau de bord
          </Link>
        </div>
      </div>
    </div>
  );
}
