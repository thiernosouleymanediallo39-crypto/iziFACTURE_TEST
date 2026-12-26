"use client";

import { useState, type ComponentType, type CSSProperties, type SVGProps } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type StatCardTone = "green" | "orange" | "red" | "blue";

interface StatCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tone: StatCardTone;
  highlightDanger?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}

const TONE_CONFIG: Record<
  StatCardTone,
  {
    iconBox: string;
    activeBorder: string;
    pressedBorder: string;
    hoverBorder: string;
    contourRgb: string;
  }
> = {
  green: {
    iconBox:
      "bg-[#EEF9F2] text-[#15803D] border border-[#16A34A]/15 group-hover:bg-[#E2F6EA]",
    activeBorder: "border-[#16A34A]/50 ring-2 ring-[#16A34A]/14",
    pressedBorder: "border-[#16A34A]/60",
    hoverBorder: "hover:border-[#16A34A]/30",
    contourRgb: "22, 163, 74",
  },
  orange: {
    iconBox:
      "bg-[#FFF6EB] text-[#C25E00] border border-[#D97706]/15 group-hover:bg-[#FEEBD3]",
    activeBorder: "border-[#D97706]/50 ring-2 ring-[#D97706]/14",
    pressedBorder: "border-[#D97706]/60",
    hoverBorder: "hover:border-[#D97706]/30",
    contourRgb: "217, 119, 6",
  },
  red: {
    iconBox:
      "bg-[#FEF1F1] text-[#C81E1E] border border-[#DC2626]/15 group-hover:bg-[#FDE2E2]",
    activeBorder: "border-[#DC2626]/50 ring-2 ring-[#DC2626]/14",
    pressedBorder: "border-[#DC2626]/60",
    hoverBorder: "hover:border-[#DC2626]/30",
    contourRgb: "220, 38, 38",
  },
  blue: {
    iconBox:
      "bg-[#EFF5FF] text-[#1D4ED8] border border-[#2563EB]/15 group-hover:bg-[#E1EDFE]",
    activeBorder: "border-[#2563EB]/50 ring-2 ring-[#2563EB]/14",
    pressedBorder: "border-[#2563EB]/60",
    hoverBorder: "hover:border-[#2563EB]/30",
    contourRgb: "37, 99, 235",
  },
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone,
  highlightDanger = false,
  selected = false,
  onSelect,
}: StatCardProps) {
  const [tapCount, setTapCount] = useState(0);
  const [isPressed, setIsPressed] = useState(false);
  const styles = TONE_CONFIG[tone];

  const handleActivate = () => {
    setTapCount((c) => c + 1);
    onSelect?.();
  };

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onPointerDown={() => setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onClick={handleActivate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleActivate();
        }
      }}
      style={{ "--contour-rgb": styles.contourRgb } as CSSProperties}
      className={cn(
        "group relative flex h-full cursor-pointer select-none flex-col justify-between bg-white px-3.5 py-3.5 shadow-none transition-all duration-150 sm:px-5 sm:py-4.5",
        selected
          ? styles.activeBorder
          : cn("border-[#E5E7EB]", styles.hoverBorder),
        isPressed && cn("scale-[0.975]", styles.pressedBorder)
      )}
    >
      {/* Onde de contour dédiée remontée à chaque tap (fiable sur iOS Safari & Android Chrome) */}
      {tapCount > 0 && (
        <span
          key={tapCount}
          aria-hidden="true"
          style={{ "--contour-rgb": styles.contourRgb } as CSSProperties}
          className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
        />
      )}

      <div className="flex items-start justify-between gap-2 sm:items-center sm:gap-3">
        <span className="text-[12px] font-medium leading-tight text-[#525866] sm:text-[13px]">
          {title}
        </span>
        <span
          key={tapCount > 0 ? `icon-${tapCount}` : "icon-idle"}
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] transition-transform duration-150 group-hover:scale-105 sm:h-8 sm:w-8",
            styles.iconBox,
            isPressed && "scale-90",
            tapCount > 0 && "animate-icon-tap"
          )}
        >
          <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        </span>
      </div>

      <p
        className={cn(
          "mt-3 break-words text-[17px] font-bold leading-tight tracking-[-0.025em] tabular-nums sm:mt-4.5 sm:text-[22px] xl:text-[23px]",
          highlightDanger ? "text-[#B91C1C]" : "text-[#111827]"
        )}
      >
        {value}
      </p>

      <p className="mt-1.5 text-[11px] leading-snug text-[#717784] sm:text-[12px]">
        {subtitle}
      </p>
    </Card>
  );
}
