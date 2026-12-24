"use client";

import {
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import { formatMoneyInputValue, parseMoneyInputValue } from "@/lib/money";
import { cn } from "@/lib/utils";

interface MoneyInputProps {
  id?: string;
  value: string | number;
  onValueChange: (rawDigits: string, numericValue: number) => void;
  currencySymbol?: string;
  showCurrencySuffix?: boolean;
  placeholder?: string;
  enterKeyHint?:
    | "enter"
    | "done"
    | "go"
    | "next"
    | "previous"
    | "search"
    | "send";
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
  inputRef?: Ref<HTMLInputElement>;
  wrapperClassName?: string;
  inputClassName?: string;
  "aria-label"?: string;
}

function assignRef(ref: Ref<HTMLInputElement> | undefined, el: HTMLInputElement | null) {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(el);
  } else {
    (ref as { current: HTMLInputElement | null }).current = el;
  }
}

/**
 * Champ montant professionnel :
 * - Formate automatiquement les milliers pendant la frappe ("5000" -> "5 000")
 * - Affiche le symbole de la devise active ("FCFA", "GNF", "€"...) dans le champ
 * - Utilise le pavé numérique natif mobile (inputMode="numeric") et préserve le curseur
 */
export function MoneyInput({
  id,
  value,
  onValueChange,
  currencySymbol = "FCFA",
  showCurrencySuffix = true,
  placeholder = "0",
  enterKeyHint,
  onKeyDown,
  onBlur,
  inputRef,
  wrapperClassName,
  inputClassName,
  "aria-label": ariaLabel,
}: MoneyInputProps) {
  const localRef = useRef<HTMLInputElement | null>(null);
  const formattedValue = formatMoneyInputValue(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const caret = input.selectionStart ?? input.value.length;
    const digitsBeforeCaret = input.value
      .slice(0, caret)
      .replace(/\D/g, "").length;

    const rawDigits = input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    const nextFormatted = formatMoneyInputValue(rawDigits);
    const numeric = parseMoneyInputValue(rawDigits);

    onValueChange(rawDigits, numeric);

    // Restaure la position du curseur après reformatage avec espaces
    window.requestAnimationFrame(() => {
      const el = localRef.current;
      if (!el || document.activeElement !== el) return;
      let seenDigits = 0;
      let nextCaret = 0;
      for (let i = 0; i < nextFormatted.length; i += 1) {
        if (seenDigits >= digitsBeforeCaret) break;
        if (/\d/.test(nextFormatted[i])) {
          seenDigits += 1;
        }
        nextCaret = i + 1;
      }
      try {
        el.setSelectionRange(nextCaret, nextCaret);
      } catch {
        // Ignore sur navigateurs ne supportant pas setSelectionRange
      }
    });
  };

  return (
    <div className={cn("relative flex items-center", wrapperClassName)}>
      <input
        ref={(el) => {
          localRef.current = el;
          assignRef(inputRef, el);
        }}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint={enterKeyHint}
        value={formattedValue}
        onChange={handleChange}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn(
          "h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] font-medium text-[#111827] tabular-nums placeholder:font-normal placeholder:text-[#9CA3AF] focus:border-[#111827]/45 focus:outline-none sm:text-[14px]",
          showCurrencySuffix && "pr-16",
          inputClassName
        )}
      />
      {showCurrencySuffix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 inline-flex items-center rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11.5px] font-semibold tracking-[0.02em] text-[#4B5563]"
        >
          {currencySymbol}
        </span>
      )}
    </div>
  );
}
