import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] px-4 py-8 sm:px-6 sm:py-12">
      <div className="w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <Link href="/login" className="rounded-lg">
            <BrandLogo />
          </Link>
          <p className="mt-2.5 text-[13px] text-[#6B7280]">
            Facturation simple et conforme en FCFA
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:p-7">
          {children}
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[12px] text-[#717784]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#6B7280]" />
          Session sécurisée par Supabase Auth
        </p>
      </div>
    </div>
  );
}
