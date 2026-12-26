"use client";

import { useMemo, useRef, useState, type Ref } from "react";
import { Sparkles, X } from "lucide-react";
import {
  useMockStore,
  type RememberedProduct,
} from "@/lib/mock-store";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

function normalize(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function renderHighlightedMatch(text: string, rawQuery: string) {
  const q = rawQuery.trim();
  if (!q) return text;
  const normText = normalize(text);
  const normQuery = normalize(q);
  const idx = normText.indexOf(normQuery);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);

  return (
    <>
      {before}
      <mark className="rounded bg-[#FEF3C7] px-0.5 font-semibold text-[#111827]">
        {match}
      </mark>
      {after}
    </>
  );
}

interface ProductAutocompleteInputProps {
  id: string;
  inputRef?: Ref<HTMLInputElement>;
  value: string;
  unitPrice?: number;
  enterKeyHint?: "next" | "send" | "done" | "enter";
  placeholder?: string;
  onChangeValue: (description: string) => void;
  onSelectProduct: (product: RememberedProduct) => void;
  onEnterKey?: () => void;
}

export function ProductAutocompleteInput({
  id,
  inputRef,
  value,
  unitPrice = 0,
  enterKeyHint = "next",
  placeholder = "Tapez la 1re lettre d'un produit...",
  onChangeValue,
  onSelectProduct,
  onEnterKey,
}: ProductAutocompleteInputProps) {
  const { savedProducts, company, rememberProduct, removeRememberedProduct } =
    useMockStore();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const blurTimerRef = useRef<number | null>(null);

  const suggestions = useMemo(() => {
    const q = normalize(value);

    if (!q) {
      return [...savedProducts]
        .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
        .slice(0, 8);
    }

    const scored: Array<{ product: RememberedProduct; score: number }> = [];

    for (const product of savedProducts) {
      const normDesc = normalize(product.description);
      if (normDesc === q) continue;

      if (normDesc.startsWith(q)) {
        // Priorité maximale : commence exactement par l'initiale / le début saisi
        scored.push({ product, score: 300 + product.usageCount });
      } else {
        const words = normDesc.split(/\s+/);
        if (words.some((w) => w.startsWith(q))) {
          scored.push({ product, score: 200 + product.usageCount });
        } else if (normDesc.includes(q)) {
          scored.push({ product, score: 100 + product.usageCount });
        }
      }
    }

    return scored
      .sort(
        (a, b) =>
          b.score - a.score || b.product.lastUsedAt - a.product.lastUsedAt
      )
      .slice(0, 8)
      .map((entry) => entry.product);
  }, [savedProducts, value]);

  const showDropdown = open && suggestions.length > 0;
  const clampedActiveIndex =
    suggestions.length > 0
      ? Math.min(activeIndex, suggestions.length - 1)
      : 0;

  const choose = (product: RememberedProduct) => {
    if (blurTimerRef.current) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    onSelectProduct(product);
    setOpen(false);
    setActiveIndex(0);
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        autoComplete="off"
        enterKeyHint={enterKeyHint}
        value={value}
        onFocus={() => {
          if (blurTimerRef.current) {
            window.clearTimeout(blurTimerRef.current);
            blurTimerRef.current = null;
          }
          setOpen(true);
          setActiveIndex(0);
        }}
        onBlur={() => {
          // Mémorise immédiatement le produit saisi dès qu'on quitte le champ
          if (value.trim().length >= 2) {
            rememberProduct(value, unitPrice);
          }
          blurTimerRef.current = window.setTimeout(() => setOpen(false), 200);
        }}
        onChange={(e) => {
          onChangeValue(e.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && showDropdown) {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % suggestions.length);
            return;
          }
          if (e.key === "ArrowUp" && showDropdown) {
            e.preventDefault();
            setActiveIndex((i) =>
              i <= 0 ? suggestions.length - 1 : i - 1
            );
            return;
          }
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (e.key === "Tab" && showDropdown && value.trim().length > 0) {
            const target = suggestions[clampedActiveIndex];
            if (target) {
              e.preventDefault();
              choose(target);
            }
            return;
          }
          if (e.key === "Enter") {
            // Bloque toujours l'envoi involontaire du formulaire sur Entrée
            e.preventDefault();

            // Si l'utilisateur tape une recherche et qu'une suggestion correspond, on la sélectionne d'abord
            if (showDropdown && value.trim().length > 0) {
              const target = suggestions[clampedActiveIndex];
              if (target) {
                choose(target);
                return;
              }
            }

            setOpen(false);
            onEnterKey?.();
          }
        }}
        placeholder={placeholder}
        className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111827]/40 focus:outline-none sm:h-9.5 sm:text-[13px]"
      />

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Produits mémorisés"
          className="animate-soft-fade absolute left-0 right-0 top-[calc(100%+5px)] z-50 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_14px_36px_rgba(17,24,39,0.14)]"
        >
          <div className="flex items-center justify-between border-b border-[#F3F4F6] bg-[#FAFAFA] px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[#6B7280]" />
              Suggestions ({suggestions.length})
            </span>
            <span>Prix unitaire</span>
          </div>

          <ul className="max-h-60 overflow-y-auto py-1">
            {suggestions.map((product, index) => {
              const isHighlighted = index === clampedActiveIndex;
              return (
                <li key={product.id}>
                  <div
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setActiveIndex(index)}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      choose(product);
                    }}
                    className={cn(
                      "group flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-[12.5px] transition-colors",
                      isHighlighted
                        ? "bg-[#F3F4F6] text-[#111827]"
                        : "text-[#374151] hover:bg-[#F9FAFB]"
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {renderHighlightedMatch(product.description, value)}
                    </span>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {product.lastUnitPrice > 0 && (
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11.5px] font-semibold text-[#111827] ring-1 ring-inset ring-black/[0.06] tabular-nums">
                          {formatMoney(product.lastUnitPrice, company.currency)}
                        </span>
                      )}
                      <button
                        type="button"
                        title="Oublier ce produit"
                        aria-label={`Oublier ${product.description}`}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          removeRememberedProduct(product.id);
                        }}
                        className="inline-flex h-5 w-5 items-center justify-center rounded text-[#9CA3AF] opacity-80 transition-colors hover:bg-[#FEE2E2] hover:text-[#C81E1E] sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
