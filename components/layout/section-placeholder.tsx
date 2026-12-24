import Link from "next/link";
import { ArrowLeft, Construction } from "lucide-react";
import { Card } from "@/components/ui/card";

interface SectionPlaceholderProps {
  title: string;
  description: string;
}

export function SectionPlaceholder({
  title,
  description,
}: SectionPlaceholderProps) {
  return (
    <div className="space-y-6">
      <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827]">
        {title}
      </h1>

      <Card className="flex flex-col items-center justify-center border-[#E5E7EB] px-6 py-16 text-center shadow-none">
        <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#111827]">
          <Construction className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-[15.5px] font-semibold text-[#111827]">
          Page prête pour la prochaine étape
        </h2>
        <p className="mt-1.5 max-w-md text-[13.5px] text-[#6B7280]">
          {description}
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg bg-[#111111] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#27272A]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour au Dashboard
        </Link>
      </Card>
    </div>
  );
}
