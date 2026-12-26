"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, MoreHorizontal } from "lucide-react";
import { STATUS_OPTIONS } from "@/components/invoices/status-badge";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import { useMockStore } from "@/lib/mock-store";
import { cn } from "@/lib/utils";

interface InvoiceRowStatusMenuProps {
  invoiceId: string;
  currentStatus: InvoiceDisplayStatus;
  invoiceNumber?: string;
}

const MENU_WIDTH = 224;
const MENU_ESTIMATED_HEIGHT = 360;

export function InvoiceRowStatusMenu({
  invoiceId,
  currentStatus,
  invoiceNumber,
}: InvoiceRowStatusMenuProps) {
  const { updateInvoiceStatus } = useMockStore();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const computePosition = () => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    let left = rect.right - MENU_WIDTH;
    if (left < 12) left = 12;
    if (left + MENU_WIDTH > viewportW - 12) {
      left = viewportW - MENU_WIDTH - 12;
    }

    const spaceBelow = viewportH - rect.bottom;
    const top =
      spaceBelow >= MENU_ESTIMATED_HEIGHT || spaceBelow >= rect.top
        ? Math.min(rect.bottom + 6, viewportH - 12)
        : Math.max(12, rect.top - MENU_ESTIMATED_HEIGHT - 6);

    setCoords({ top, left });
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    const handleViewportChange = () => {
      setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open]);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (saving) return;
    if (!open) {
      computePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const handleSelectStatus = async (
    e: React.MouseEvent<HTMLButtonElement>,
    nextStatus: InvoiceDisplayStatus
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(false);
    if (nextStatus === currentStatus || saving) return;

    setSaving(true);
    try {
      await updateInvoiceStatus(invoiceId, nextStatus);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={saving}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          invoiceNumber
            ? `Changer le statut de la facture ${invoiceNumber}`
            : "Changer le statut de la facture"
        }
        title="Changer le statut"
        onClick={handleToggle}
        onPointerDown={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#111827]/15 cursor-pointer",
          open && "bg-[#F3F4F6] text-[#111827]"
        )}
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin text-[#4B5563]" />
        ) : (
          <MoreHorizontal className="h-4 w-4" />
        )}
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Statuts de la facture"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: MENU_WIDTH,
            }}
            className="animate-soft-fade z-[100] max-h-[min(380px,calc(100vh-24px))] overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.14)]"
          >
            <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
              Statut de la facture
            </p>
            <div className="space-y-0.5">
              {STATUS_OPTIONS.map((opt) => {
                const selected = currentStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={(e) => void handleSelectStatus(e, opt.value)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors active:scale-[0.98] cursor-pointer",
                      selected
                        ? "bg-[#F3F4F6] font-medium text-[#111827]"
                        : "text-[#374151] hover:bg-[#F9FAFB]"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          opt.dotClass
                        )}
                      />
                      <span>{opt.label}</span>
                    </span>
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#111827]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
