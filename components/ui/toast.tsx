"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "info" | "error";

export interface ToastPayload {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends Required<Pick<ToastPayload, "title" | "variant">> {
  id: string;
  description?: string;
}

interface ToastContextValue {
  toast: (payload: ToastPayload) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
  dismiss: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "success",
      durationMs = 3400,
    }: ToastPayload) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, description, variant }]);

      const timer = window.setTimeout(() => {
        dismiss(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}

      {/* Conteneur flottant responsive (haut-droit sur desktop, haut-centré sur mobile au-dessus du contenu) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 top-3 z-[80] flex flex-col items-center gap-2 sm:inset-x-auto sm:top-auto sm:right-5 sm:bottom-5 sm:w-[360px] sm:items-end"
      >
        {items.map((item) => {
          const isError = item.variant === "error";
          const isInfo = item.variant === "info";
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                "animate-soft-fade pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-[0_12px_32px_rgba(17,24,39,0.14)] backdrop-blur-md",
                isError
                  ? "border-[#FECACA]"
                  : isInfo
                    ? "border-[#DBEAFE]"
                    : "border-[#E5E7EB]"
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                  isError
                    ? "bg-[#FDECEC] text-[#C81E1E]"
                    : isInfo
                      ? "bg-[#EFF5FF] text-[#1D4ED8]"
                      : "bg-[#E6F7ED] text-[#15803D]"
                )}
              >
                {isError ? (
                  <AlertCircle className="h-3.5 w-3.5" />
                ) : isInfo ? (
                  <Info className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#111827]">
                  {item.title}
                </p>
                {item.description && (
                  <p className="mt-0.5 text-[12px] leading-snug text-[#6B7280]">
                    {item.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Fermer la notification"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
