"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
}

/**
 * Logo minimaliste IziFacture fidèle à la capture :
 * carré noir arrondi avec monogramme "I" et micro-rebond tactile (desktop + mobile).
 */
export function BrandLogo({ className }: BrandLogoProps) {
  const [tapCount, setTapCount] = useState(0);
  const [pressed, setPressed] = useState(false);

  return (
    <div
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onClick={() => setTapCount((c) => c + 1)}
      className={cn(
        "group inline-flex items-center gap-2.5 select-none transition-transform duration-150",
        pressed && "scale-[0.95]",
        className
      )}
    >
      <span
        key={tapCount > 0 ? `logo-${tapCount}` : "logo-idle"}
        aria-hidden="true"
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-[15px] font-bold text-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-transform duration-150 group-hover:scale-105",
          pressed && "scale-90",
          tapCount > 0 && "animate-icon-tap"
        )}
      >
        I
      </span>
      <span className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#111111]">
        IziFacture
      </span>
    </div>
  );
}
