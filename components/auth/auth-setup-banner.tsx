import { Info } from "lucide-react";

export function AuthSetupBanner() {
  return (
    <div
      role="status"
      className="mb-5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[12.5px] leading-relaxed text-[#92400E]"
    >
      <div className="flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
        <div>
          <p className="font-semibold text-[#78350F]">
            Configuration Supabase requise
          </p>
          <p className="mt-1">
            Ajoutez{" "}
            <code className="rounded bg-[#FEF3C7] px-1 py-0.5 font-mono text-[11.5px]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            et{" "}
            <code className="rounded bg-[#FEF3C7] px-1 py-0.5 font-mono text-[11.5px]">
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
            </code>{" "}
            dans votre fichier{" "}
            <code className="rounded bg-[#FEF3C7] px-1 py-0.5 font-mono text-[11.5px]">
              .env.local
            </code>{" "}
            puis redémarrez le serveur.
          </p>
        </div>
      </div>
    </div>
  );
}
