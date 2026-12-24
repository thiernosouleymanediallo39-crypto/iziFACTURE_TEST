"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  ALL_WORLD_CURRENCIES,
  CURRENCY_GROUP_LABELS,
  getCurrencyByCode,
  type CurrencyDefinition,
  type CurrencyGroup,
} from "@/lib/currencies";
import { cn } from "@/lib/utils";

const GROUP_ORDER: CurrencyGroup[] = [
  "west_central_africa",
  "major_international",
  "rest_of_africa",
  "rest_of_world",
];

function normalize(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

interface CurrencyPickerProps {
  value: string;
  onChange: (code: string) => void;
}

export function CurrencyPicker({ value, onChange }: CurrencyPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => getCurrencyByCode(value), [value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    window.setTimeout(() => searchInputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const groupedResults = useMemo(() => {
    const q = normalize(query);
    const filtered = q
      ? ALL_WORLD_CURRENCIES.filter((cur) => {
          const hay = normalize(
            `${cur.code} ${cur.symbol} ${cur.name} ${cur.keywords}`
          );
          return hay.includes(q);
        })
      : ALL_WORLD_CURRENCIES;

    const groups: Array<{
      group: CurrencyGroup;
      label: string;
      items: CurrencyDefinition[];
    }> = [];

    for (const group of GROUP_ORDER) {
      const items = filtered.filter((c) => c.group === group);
      if (items.length > 0) {
        groups.push({
          group,
          label: CURRENCY_GROUP_LABELS[group],
          items,
        });
      }
    }
    return groups;
  }, [query]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setQuery("");
          setOpen((prev) => !prev);
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-[15px] text-[#111827] transition-all duration-150 sm:text-[13.5px] cursor-pointer",
          open
            ? "border-[#111827]/40 ring-2 ring-[#111827]/8"
            : "border-[#E5E7EB] hover:border-[#D1D5DB]"
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="shrink-0 rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11.5px] font-semibold text-[#111827] tabular-nums">
            {selected.code}
          </span>
          <span className="truncate font-medium">{selected.name}</span>
          {selected.symbol !== selected.code && (
            <span className="shrink-0 text-[12px] text-[#6B7280]">
              ({selected.symbol})
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[#6B7280] transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choisir une devise"
          className="animate-soft-fade absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_16px_40px_rgba(17,24,39,0.14)]"
        >
          {/* Barre de recherche intégrée */}
          <div className="border-b border-[#F1F2F5] bg-[#FAFAFA] p-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#9CA3AF]" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher : GNF, Dalasi, Euro, Dollar, Guinée..."
                className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white pl-8 pr-7 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#111827]/35 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Effacer"
                  className="absolute right-2 text-[#9CA3AF] hover:text-[#111827] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Liste groupée des ~150+ devises mondiales */}
          <div className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {groupedResults.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12.5px] text-[#6B7280]">
                Aucune devise trouvée pour « {query} »
              </p>
            ) : (
              groupedResults.map((section) => (
                <div key={section.group} className="pb-1">
                  <p className="sticky top-0 z-10 bg-white/95 px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] backdrop-blur-sm">
                    {section.label}
                  </p>
                  {section.items.map((cur) => {
                    const isSelected = cur.code === selected.code;
                    return (
                      <button
                        key={cur.code}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChange(cur.code);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] transition-colors cursor-pointer",
                          isSelected
                            ? "bg-[#F3F4F6] font-medium text-[#111827]"
                            : "text-[#374151] hover:bg-[#F9FAFB]"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="w-11 shrink-0 font-mono text-[11.5px] font-semibold text-[#111827]">
                            {cur.code}
                          </span>
                          <span className="truncate">{cur.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="text-[11.5px] text-[#6B7280]">
                            {cur.symbol}
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 text-[#111827]" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[#F1F2F5] bg-[#FAFAFA] px-3 py-1.5 text-[11px] text-[#717784]">
            {ALL_WORLD_CURRENCIES.length} devises mondiales disponibles (ISO 4217)
          </div>
        </div>
      )}
    </div>
  );
}
