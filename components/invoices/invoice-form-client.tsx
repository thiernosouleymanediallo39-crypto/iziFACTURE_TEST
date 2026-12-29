"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandLogo } from "@/components/ui/logo";
import { InvoiceCreditNotice } from "@/components/credits/invoice-credit-notice";
import { StatusBadge } from "@/components/invoices/status-badge";
import { ProductAutocompleteInput } from "@/components/invoices/product-autocomplete-input";
import {
  computeInvoiceTotals,
  computeLineTotal,
  type DiscountType,
  type InvoiceLineInput,
} from "@/lib/invoice-math";
import { useMockStore } from "@/lib/mock-store";
import { getClientOutstandingSummary } from "@/lib/client-balance";
import { getCurrencySymbol } from "@/lib/currencies";
import { formatDateDMY } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  PAYMENT_METHODS,
  type InvoiceDisplayStatus,
  type PaymentMethod,
} from "@/lib/mock-dashboard-data";
import { cn } from "@/lib/utils";

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysISO(baseIso: string, days: number): string {
  const date = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return baseIso;
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEmptyLine(): InvoiceLineInput {
  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: "",
    quantity: 1,
    unitPrice: 0,
  };
}

interface InvoiceFormClientProps {
  editInvoiceId?: string;
}

export function InvoiceFormClient({ editInvoiceId }: InvoiceFormClientProps) {
  const { hydrated, getInvoiceById } = useMockStore();

  if (editInvoiceId && !hydrated) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-52 rounded-lg" />
        <Card className="border-[#E5E7EB] bg-white p-6 shadow-none">
          <div className="space-y-4">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </div>
        </Card>
      </div>
    );
  }

  const existing = editInvoiceId ? getInvoiceById(editInvoiceId) : undefined;
  return (
    <InvoiceFormInner
      key={existing?.id ?? "new"}
      editInvoiceId={editInvoiceId}
      existing={existing}
    />
  );
}

function InvoiceFormInner({
  editInvoiceId,
  existing,
}: {
  editInvoiceId?: string;
  existing: ReturnType<ReturnType<typeof useMockStore>["getInvoiceById"]>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedClientId = searchParams.get("clientId");
  const {
    clients,
    invoices,
    savedProducts,
    company,
    credits,
    subscriptionUntil,
    rememberProduct,
    addInvoice,
    updateInvoice,
  } = useMockStore();

  const isEditing = Boolean(editInvoiceId && existing);

  const defaultIssueDate = useMemo(() => getTodayISO(), []);
  const defaultDueDate = useMemo(
    () => addDaysISO(defaultIssueDate, company.defaultPaymentTermsDays ?? 15),
    [defaultIssueDate, company.defaultPaymentTermsDays]
  );

  const [clientId, setClientId] = useState<string>(
    existing?.clientId ??
      (preselectedClientId &&
      clients.some((c) => c.id === preselectedClientId)
        ? preselectedClientId
        : clients[0]?.id ?? "")
  );
  const [issueDate, setIssueDate] = useState<string>(
    existing?.issueDate ?? defaultIssueDate
  );
  const [dueDate, setDueDate] = useState<string>(
    existing?.dueDate ?? defaultDueDate
  );
  const [items, setItems] = useState<InvoiceLineInput[]>(
    existing?.items?.length
      ? existing.items.map((i) => ({ ...i }))
      : [createEmptyLine()]
  );
  const [notes, setNotes] = useState<string>(
    existing?.notes ?? company.defaultNotes
  );
  const activeTaxRate = existing?.taxRate ?? company.defaultTaxRate ?? 18;
  const currency = company.currency;
  const currencySymbol = getCurrencySymbol(currency);
  const [showPreview, setShowPreview] = useState<boolean>(true);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Remise globale optionnelle (% ou montant fixe)
  const [discountType, setDiscountType] = useState<DiscountType>(
    existing?.discountType ?? "none"
  );
  const [discountValue, setDiscountValue] = useState<string>(
    existing?.discountValue && existing.discountValue > 0
      ? String(existing.discountValue)
      : ""
  );

  // Acompte initial optionnel (en création)
  const [hasDeposit, setHasDeposit] = useState<boolean>(false);
  const [depositAmount, setDepositAmount] = useState<string>("");
  const [depositMethod, setDepositMethod] = useState<PaymentMethod>("Wave");
  const [depositDelivered, setDepositDelivered] = useState<boolean>(true);

  // Effets tactiles sur le CTA Enregistrer
  const [saveCtaTap, setSaveCtaTap] = useState(0);
  const [saveCtaPressed, setSaveCtaPressed] = useState(false);

  // Gestion du focus sur les champs d'une ligne (Description -> Quantité -> Prix -> Ligne suivante)
  const descInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const qtyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const priceInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [pendingFocusLineId, setPendingFocusLineId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (!pendingFocusLineId) return;
    const inputEl = descInputRefs.current[pendingFocusLineId];
    if (inputEl) {
      inputEl.focus();
      inputEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const timer = window.setTimeout(() => setPendingFocusLineId(null), 0);
    return () => window.clearTimeout(timer);
  }, [pendingFocusLineId, items]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId),
    [clients, clientId]
  );

  const clientOutstanding = useMemo(
    () =>
      clientId
        ? getClientOutstandingSummary(invoices, clientId, existing?.id)
        : { invoices: [], totalRemaining: 0, hasPartialDeposit: false, label: "" },
    [invoices, clientId, existing?.id]
  );

  const totals = useMemo(
    () =>
      computeInvoiceTotals(items, activeTaxRate, {
        type: discountType,
        value: Number(discountValue) || 0,
      }),
    [items, activeTaxRate, discountType, discountValue]
  );
  const cleanDeposit = useMemo(() => {
    if (isEditing || !hasDeposit) return 0;
    const raw = Math.round(Number(depositAmount) || 0);
    return Math.max(0, Math.min(raw, totals.total));
  }, [isEditing, hasDeposit, depositAmount, totals.total]);
  const previewRemaining = Math.max(0, totals.total - cleanDeposit);

  if (editInvoiceId && !existing) {
    return (
      <div className="animate-soft-fade space-y-6">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour aux factures
        </Link>
        <Card className="border-[#E5E7EB] bg-white px-6 py-16 text-center shadow-none">
          <h1 className="text-[16px] font-semibold text-[#111827]">
            Facture introuvable
          </h1>
          <p className="mt-1.5 text-[13px] text-[#717784]">
            Impossible de modifier cette facture car elle n&apos;existe plus.
          </p>
        </Card>
      </div>
    );
  }

  const updateLine = (
    lineId: string,
    patch: Partial<Pick<InvoiceLineInput, "description" | "quantity" | "unitPrice">>
  ) => {
    setItems((prev) =>
      prev.map((line) => (line.id === lineId ? { ...line, ...patch } : line))
    );
  };

  const addLine = (focusNew = false) => {
    const nextLine = createEmptyLine();
    setItems((prev) => [...prev, nextLine]);
    if (focusNew) {
      setPendingFocusLineId(nextLine.id);
    }
  };

  const focusElement = (el: HTMLInputElement | null | undefined, selectText = false) => {
    if (!el) return;
    el.focus();
    if (selectText) {
      try {
        el.select();
      } catch {
        // Certains navigateurs mobiles refusent select() sur type="number"
      }
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  /**
   * Parcours fluide avec la touche Entrée (mobile & desktop) :
   * 1. Description remplie + Entrée -> passe sur Quantité
   * 2. Quantité + Entrée            -> passe sur Prix unitaire
   * 3. Prix unitaire + Entrée       -> mémorise le produit et passe au Produit suivant
   * 4. Ligne vide + Entrée          -> ferme simplement le clavier (enregistrement via le bouton CTA)
   */
  const handleDescriptionEnter = (line: InvoiceLineInput) => {
    const trimmedDesc = line.description.trim();
    if (trimmedDesc.length > 0) {
      if (trimmedDesc.length >= 2) {
        rememberProduct(trimmedDesc, line.unitPrice);
      }
      focusElement(qtyInputRefs.current[line.id], true);
      return;
    }

    descInputRefs.current[line.id]?.blur();
  };

  const handleQuantityEnter = (line: InvoiceLineInput) => {
    focusElement(priceInputRefs.current[line.id], true);
  };

  const handlePriceEnter = (line: InvoiceLineInput, lineIndex: number) => {
    const trimmedDesc = line.description.trim();
    if (trimmedDesc.length >= 2) {
      rememberProduct(trimmedDesc, line.unitPrice);
    }

    const nextLine = items[lineIndex + 1];
    if (nextLine) {
      focusElement(descInputRefs.current[nextLine.id]);
    } else {
      addLine(true);
    }
  };

  const quickPickProduct = (product: {
    description: string;
    lastUnitPrice: number;
  }) => {
    setItems((prev) => {
      const emptyIdx = prev.findIndex((line) => line.description.trim() === "");
      if (emptyIdx >= 0) {
        return prev.map((line, i) =>
          i === emptyIdx
            ? {
                ...line,
                description: product.description,
                unitPrice:
                  product.lastUnitPrice > 0
                    ? product.lastUnitPrice
                    : line.unitPrice,
              }
            : line
        );
      }
      return [
        ...prev,
        {
          id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          description: product.description,
          quantity: 1,
          unitPrice: product.lastUnitPrice,
        },
      ];
    });
  };

  const removeLine = (lineId: string) => {
    setItems((prev) =>
      prev.length <= 1 ? prev : prev.filter((line) => line.id !== lineId)
    );
  };

  const submitInvoice = async (targetStatus: InvoiceDisplayStatus) => {
    if (isSubmitting) return;
    setErrorMessage(null);

    if (!clientId) {
      setErrorMessage("Veuillez sélectionner un client.");
      return;
    }
    if (!issueDate || !dueDate) {
      setErrorMessage("Veuillez renseigner les dates d'émission et d'échéance.");
      return;
    }
    if (dueDate < issueDate) {
      setErrorMessage(
        "La date d'échéance doit être postérieure ou égale à la date d'émission."
      );
      return;
    }

    const cleanedItems = items.filter(
      (line) => line.description.trim().length > 0
    );
    if (cleanedItems.length === 0) {
      setErrorMessage(
        "Ajoutez au moins une ligne de facture avec une description."
      );
      return;
    }

    if (
      !isEditing &&
      hasDeposit &&
      Math.round(Number(depositAmount) || 0) > totals.total
    ) {
      setErrorMessage(
        `L'acompte ne peut pas dépasser le Total TTC (${formatMoney(totals.total, currency)}).`
      );
      return;
    }

    const payload = {
      clientId,
      issueDate,
      dueDate,
      items: cleanedItems.map((line) => ({
        ...line,
        description: line.description.trim(),
        quantity: Math.max(0, Number(line.quantity) || 0),
        unitPrice: Math.max(0, Math.round(Number(line.unitPrice) || 0)),
      })),
      taxRate: activeTaxRate,
      discountType,
      discountValue:
        discountType === "none" ? 0 : Math.max(0, Number(discountValue) || 0),
      status: targetStatus,
      notes: notes.trim() || undefined,
      initialDeposit:
        !isEditing && hasDeposit && cleanDeposit > 0
          ? {
              amount: cleanDeposit,
              method: depositMethod,
              delivered: depositDelivered,
            }
          : undefined,
    };

    setIsSubmitting(true);
    try {
      if (isEditing && existing) {
        const res = await updateInvoice(existing.id, payload);
        if (!res.ok) {
          setErrorMessage(res.error);
          setIsSubmitting(false);
          return;
        }
        router.push(`/invoices/${existing.id}`);
      } else {
        const res = await addInvoice(payload);
        if (!res.ok) {
          setErrorMessage(res.error);
          setIsSubmitting(false);
          return;
        }
        router.push(`/invoices/${res.invoice.id}`);
      }
    } catch {
      setErrorMessage("Une erreur est survenue lors de l'enregistrement.");
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitInvoice("sent");
  };

  const previewSheet = (
    <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#EFEFF2] pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9CA3AF]">
            Aperçu facture
          </p>
          <p className="mt-1 text-[16px] font-bold text-[#111827] tabular-nums">
            {existing?.number ?? "Attribué à l'enregistrement"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {company.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={company.logoDataUrl}
              alt={company.name}
              className="h-9 w-9 rounded-lg border border-[#EAECEF] object-contain p-0.5"
            />
          ) : (
            <BrandLogo />
          )}
          <StatusBadge status={existing?.status ?? "draft"} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 text-[12px]">
        <div>
          <p className="text-[#9CA3AF]">Émis par</p>
          <p className="mt-0.5 font-semibold text-[#111827]">{company.name}</p>
          <p className="text-[#6B7280]">
            {[company.city, company.country].filter(Boolean).join(", ")}
          </p>
        </div>
        <div>
          <p className="text-[#9CA3AF]">Facturé à</p>
          <p className="mt-0.5 font-semibold text-[#111827]">
            {selectedClient?.name ?? "Sélectionner un client"}
          </p>
          <p className="truncate text-[#6B7280]">
            {selectedClient?.email ?? "—"}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 border-y border-[#F1F2F5] py-3 text-[12px]">
        <div>
          <p className="text-[#9CA3AF]">Date d&apos;émission</p>
          <p className="mt-0.5 font-medium text-[#111827] tabular-nums">
            {formatDateDMY(issueDate)}
          </p>
        </div>
        <div>
          <p className="text-[#9CA3AF]">Date d&apos;échéance</p>
          <p className="mt-0.5 font-medium text-[#111827] tabular-nums">
            {formatDateDMY(dueDate)}
          </p>
        </div>
      </div>

      {/* Lignes dans l'aperçu */}
      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF]">
          <span>Prestation</span>
          <span>Total HT</span>
        </div>
        {items.map((line) => {
          const lineTotal = computeLineTotal(line.quantity, line.unitPrice);
          return (
            <div
              key={line.id}
              className="flex items-start justify-between gap-3 text-[12.5px]"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-[#111827]">
                  {line.description.trim() || "Description de la prestation..."}
                </p>
                <p className="text-[11.5px] text-[#717784] tabular-nums">
                  {line.quantity || 0} × {formatMoney(line.unitPrice || 0, currency)}
                </p>
              </div>
              <span className="shrink-0 font-semibold text-[#111827] tabular-nums">
                {formatMoney(lineTotal, currency)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Totaux aperçu */}
      <div className="mt-5 space-y-1.5 border-t border-[#EFEFF2] pt-4 text-[12.5px]">
        <div className="flex justify-between text-[#6B7280]">
          <span>Sous-total HT</span>
          <span className="tabular-nums">{formatMoney(totals.subtotal, currency)}</span>
        </div>
        {totals.discountTotal > 0 && (
          <div className="flex justify-between text-[#15803D]">
            <span>
              Remise{" "}
              {totals.discountType === "percent"
                ? `(${totals.discountValue} %)`
                : "(fixe)"}
            </span>
            <span className="tabular-nums">
              - {formatMoney(totals.discountTotal, currency)}
            </span>
          </div>
        )}
        <div className="flex justify-between text-[#6B7280]">
          <span>TVA ({activeTaxRate} %)</span>
          <span className="tabular-nums">{formatMoney(totals.taxAmount, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-[#E5E7EB] pt-2.5 text-[14.5px] font-bold text-[#111827]">
          <span>Total TTC</span>
          <span className="tabular-nums">{formatMoney(totals.total, currency)}</span>
        </div>
        {cleanDeposit > 0 && (
          <>
            <div className="flex justify-between text-[#15803D]">
              <span>Acompte reçu ({depositMethod})</span>
              <span className="font-semibold tabular-nums">
                - {formatMoney(cleanDeposit, currency)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-[#C2410C]">
              <span>Reste à payer</span>
              <span className="tabular-nums">
                {formatMoney(previewRemaining, currency)}
              </span>
            </div>
          </>
        )}
        {clientOutstanding.totalRemaining > 0 && (
          <div className="mt-2 space-y-1 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-[11.5px]">
            <div className="flex justify-between text-[#6D28D9]">
              <span>{clientOutstanding.label}</span>
              <span className="font-semibold tabular-nums">
                + {formatMoney(clientOutstanding.totalRemaining, currency)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-[#4C1D95]">
              <span>Total cumulé dû par le client</span>
              <span className="tabular-nums">
                {formatMoney(
                  previewRemaining + clientOutstanding.totalRemaining,
                  currency
                )}
              </span>
            </div>
          </div>
        )}
      </div>

      {notes.trim() && (
        <div className="mt-4 rounded-lg border border-[#F0F1F4] bg-[#FAFAFA] px-3 py-2 text-[11.5px] text-[#6B7280]">
          {notes}
        </div>
      )}
    </Card>
  );

  return (
    <div className="animate-soft-fade space-y-6 pb-28 sm:pb-0">
      {/* En-tête */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={isEditing && existing ? `/invoices/${existing.id}` : "/invoices"}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] transition-colors hover:text-[#111827]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEditing ? "Retour à la facture" : "Factures"}
          </Link>
          <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
            {isEditing
              ? `Modifier ${existing?.number}`
              : "Créer une facture"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Bouton aperçu sur mobile */}
          <button
            type="button"
            onClick={() => setMobilePreviewOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#111827] transition-all active:scale-[0.97] xl:hidden cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 text-[#6B7280]" />
            Aperçu
          </button>

          {/* Toggle aperçu sur grand écran */}
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="hidden h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] font-medium text-[#374151] transition-all hover:bg-[#F9FAFB] active:scale-[0.97] xl:inline-flex cursor-pointer"
          >
            <span>Afficher l&apos;aperçu</span>
            <span
              className={cn(
                "flex h-4.5 w-8 items-center rounded-full p-0.5 transition-colors",
                showPreview ? "bg-[#111111]" : "bg-[#D1D5DB]"
              )}
            >
              <span
                className={cn(
                  "h-3.5 w-3.5 rounded-full bg-white transition-transform",
                  showPreview ? "translate-x-3.5" : "translate-x-0"
                )}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Grille principale : Formulaire à gauche + Aperçu live à droite */}
      <form
        onSubmit={handleFormSubmit}
        className={cn(
          "grid grid-cols-1 gap-6",
          showPreview && "xl:grid-cols-12"
        )}
      >
        <div
          className={cn(
            "space-y-5",
            showPreview ? "xl:col-span-7" : "xl:col-span-12"
          )}
        >
          {(!isEditing || existing?.status === "draft") && (
            <InvoiceCreditNotice
              credits={credits}
              subscriptionUntil={subscriptionUntil}
            />
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
            >
              {errorMessage}
            </div>
          )}

          {/* Carte 1 : Client & Dates */}
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
            <h2 className="text-[15px] font-semibold text-[#111827]">
              Informations générales
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#717784]">
              Sélectionnez le client et les dates de facturation.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Sélection du client */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="invoice-client"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Client <span className="text-[#DC2626]">*</span>
                  </label>
                  <Link
                    href="/clients"
                    className="text-[12px] font-medium text-[#525866] underline-offset-4 hover:text-[#111827] hover:underline"
                  >
                    + Gérer les clients
                  </Link>
                </div>
                <select
                  id="invoice-client"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] transition-colors focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                >
                  <option value="" disabled>
                    Sélectionner un client...
                  </option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                      {client.email || client.phone
                        ? ` — ${client.email || client.phone}`
                        : ""}
                    </option>
                  ))}
                </select>

                {selectedClient && clientOutstanding.totalRemaining > 0 && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-[12px] text-[#4C1D95]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED]" />
                    <p className="leading-snug">
                      <strong className="font-semibold">
                        {selectedClient.name}
                      </strong>{" "}
                      a déjà un{" "}
                      <strong className="font-semibold">
                        {clientOutstanding.label.toLowerCase()} de{" "}
                        {formatMoney(clientOutstanding.totalRemaining, currency)}
                      </strong>{" "}
                      (
                      {clientOutstanding.invoices
                        .map((i) => i.number)
                        .join(", ")}
                      ). Il sera rappelé automatiquement sur cette facture et
                      son PDF.
                    </p>
                  </div>
                )}
              </div>

              {/* Date d'émission */}
              <div>
                <label
                  htmlFor="invoice-issue-date"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Date d&apos;émission <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="invoice-issue-date"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums transition-colors focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>

              {/* Date d'échéance */}
              <div>
                <label
                  htmlFor="invoice-due-date"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Date d&apos;échéance <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="invoice-due-date"
                  type="date"
                  value={dueDate}
                  min={issueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums transition-colors focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>
            </div>
          </Card>

          {/* Carte 2 : Lignes de facture */}
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#111827]">
                  Lignes de facture
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#717784]">
                  Montants en {currencySymbol} arrondis à l&apos;entier. Total calculé automatiquement.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {/* En-têtes colonnes sur desktop */}
              <div className="hidden grid-cols-12 gap-3 px-1 text-[11.5px] font-medium text-[#6B7280] sm:grid">
                <span className="col-span-5">Description</span>
                <span className="col-span-2">Qté</span>
                <span className="col-span-2">Prix unit.</span>
                <span className="col-span-2 text-right">Total HT</span>
                <span className="col-span-1" />
              </div>

              {items.map((line, idx) => {
                const lineTotal = computeLineTotal(line.quantity, line.unitPrice);
                return (
                  <div
                    key={line.id}
                    className="rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-3 sm:border-0 sm:bg-transparent sm:p-0"
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-center sm:gap-3">
                      {/* Description avec autocomplétion intelligente des produits mémorisés */}
                      <div className="sm:col-span-5">
                        <label
                          htmlFor={`desc-${line.id}`}
                          className="mb-1 block text-[11.5px] font-medium text-[#6B7280] sm:hidden"
                        >
                          Description #{idx + 1}
                        </label>
                        <ProductAutocompleteInput
                          id={`desc-${line.id}`}
                          inputRef={(el) => {
                            descInputRefs.current[line.id] = el;
                          }}
                          value={line.description}
                          unitPrice={line.unitPrice}
                          enterKeyHint={
                            line.description.trim().length === 0 ? "done" : "next"
                          }
                          placeholder="Tapez la 1re lettre d'un produit..."
                          onChangeValue={(description) =>
                            updateLine(line.id, { description })
                          }
                          onSelectProduct={(product) => {
                            updateLine(line.id, {
                              description: product.description,
                              unitPrice:
                                product.lastUnitPrice > 0
                                  ? product.lastUnitPrice
                                  : line.unitPrice,
                            });
                            window.setTimeout(() => {
                              focusElement(qtyInputRefs.current[line.id], true);
                            }, 0);
                          }}
                          onEnterKey={() => handleDescriptionEnter(line)}
                        />
                      </div>

                      {/* Quantité & Prix sur mobile en 2 colonnes */}
                      <div className="grid grid-cols-2 gap-2.5 sm:contents">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`qty-${line.id}`}
                            className="mb-1 block text-[11.5px] font-medium text-[#6B7280] sm:hidden"
                          >
                            Quantité
                          </label>
                          <input
                            ref={(el) => {
                              qtyInputRefs.current[line.id] = el;
                            }}
                            id={`qty-${line.id}`}
                            type="number"
                            min="0"
                            step="any"
                            enterKeyHint="next"
                            value={line.quantity === 0 ? "" : line.quantity}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleQuantityEnter(line);
                              }
                            }}
                            onChange={(e) =>
                              updateLine(line.id, {
                                quantity:
                                  e.target.value === ""
                                    ? 0
                                    : Number(e.target.value),
                              })
                            }
                            placeholder="1"
                            className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:h-9.5 sm:text-[13px]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`price-${line.id}`}
                            className="mb-1 block text-[11.5px] font-medium text-[#6B7280] sm:hidden"
                          >
                            Prix unitaire ({currencySymbol})
                          </label>
                          <MoneyInput
                            id={`price-${line.id}`}
                            inputRef={(el) => {
                              priceInputRefs.current[line.id] = el;
                            }}
                            value={line.unitPrice === 0 ? "" : line.unitPrice}
                            currencySymbol={currencySymbol}
                            showCurrencySuffix={false}
                            enterKeyHint="next"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handlePriceEnter(line, idx);
                              }
                            }}
                            onBlur={() => {
                              if (line.description.trim().length >= 2) {
                                rememberProduct(
                                  line.description,
                                  line.unitPrice
                                );
                              }
                            }}
                            onValueChange={(_raw, numeric) =>
                              updateLine(line.id, { unitPrice: numeric })
                            }
                            placeholder="0"
                            inputClassName="h-10 px-2.5 text-[16px] font-normal sm:h-9.5 sm:text-[13px]"
                          />
                        </div>
                      </div>

                      {/* Total ligne & supprimer */}
                      <div className="flex items-center justify-between pt-1 sm:col-span-3 sm:grid sm:grid-cols-3 sm:items-center sm:pt-0">
                        <span className="text-[12px] text-[#6B7280] sm:hidden">
                          Total ligne :
                        </span>
                        <span className="text-[13px] font-semibold text-[#111827] tabular-nums sm:col-span-2 sm:text-right">
                          {formatMoney(lineTotal, currency)}
                        </span>
                        <div className="flex justify-end sm:col-span-1">
                          <button
                            type="button"
                            onClick={() => removeLine(line.id)}
                            disabled={items.length <= 1}
                            title="Supprimer cette ligne"
                            aria-label="Supprimer cette ligne"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA3AF] transition-all duration-150 hover:bg-[#FEF2F2] hover:text-[#C81E1E] active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#9CA3AF] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Bouton ajouter une ligne (sans focus/zoom automatique sur mobile) */}
              <button
                type="button"
                onClick={() => addLine(false)}
                className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#D1D5DB] bg-[#FAFAFA] text-[13px] font-medium text-[#374151] transition-all duration-150 hover:border-[#111827]/40 hover:bg-white hover:text-[#111827] active:scale-[0.985] sm:h-9 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Ajouter une ligne
              </button>

              <p className="text-[11.5px] text-[#717784]">
                Astuce clavier : <strong className="font-medium text-[#374151]">Entrée</strong> passe de Description → Quantité → Prix → Produit suivant.
              </p>

              {/* Raccourcis produits déjà saisis (1 clic pour remplir ou ajouter une ligne) */}
              {savedProducts.length > 0 && (
                <div className="pt-2">
                  <p className="mb-2 text-[11.5px] font-medium text-[#6B7280]">
                    Produits enregistrés (cliquez pour ajouter rapidement) :
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[...savedProducts]
                      .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
                      .slice(0, 6)
                      .map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => quickPickProduct(product)}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1 text-[12px] text-[#374151] transition-all duration-150 hover:border-[#111827]/30 hover:bg-white hover:text-[#111827] active:scale-[0.96] cursor-pointer"
                        >
                          <Plus className="h-3 w-3 shrink-0 text-[#6B7280]" />
                          <span className="max-w-[180px] truncate font-medium">
                            {product.description}
                          </span>
                          {product.lastUnitPrice > 0 && (
                            <span className="shrink-0 text-[11px] text-[#6B7280] tabular-nums">
                              · {formatMoney(product.lastUnitPrice, currency)}
                            </span>
                          )}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="mt-5 border-t border-[#F1F2F5] pt-5">
              <label
                htmlFor="invoice-notes"
                className="block text-[12.5px] font-medium text-[#374151]"
              >
                Notes &amp; conditions (optionnel)
              </label>
              <textarea
                id="invoice-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Paiement accepté par Wave, Orange Money ou virement bancaire."
                className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#111827]/40 focus:outline-none sm:text-[13px]"
              />
            </div>
          </Card>

          {/* Carte 3 : Remise globale + Acompte initial optionnel + Totaux + Boutons */}
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
            {/* Remise globale (% ou montant fixe) */}
            <div className="mb-5 rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[13.5px] font-medium text-[#111827]">
                    Remise globale (HT)
                  </p>
                  <p className="text-[12px] text-[#717784]">
                    Appliquée avant TVA en pourcentage ou montant fixe.
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-white p-0.5">
                  {(
                    [
                      { key: "none", label: "Aucune" },
                      { key: "percent", label: "%" },
                      { key: "fixed", label: currencySymbol },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setDiscountType(opt.key);
                        if (opt.key === "none") setDiscountValue("");
                      }}
                      className={cn(
                        "h-7.5 rounded-md px-2.5 text-[12px] font-medium transition-colors cursor-pointer",
                        discountType === opt.key
                          ? "bg-[#111111] text-white"
                          : "text-[#525866] hover:text-[#111827]"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {discountType !== "none" && (
                <div className="mt-3 flex items-center gap-2 border-t border-[#EAECEF] pt-3">
                  {discountType === "fixed" ? (
                    <MoneyInput
                      id="invoice-discount-value"
                      value={discountValue}
                      currencySymbol={currencySymbol}
                      enterKeyHint="done"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      onValueChange={(raw) => setDiscountValue(raw)}
                      placeholder="Ex: 5 000"
                      wrapperClassName="w-full sm:max-w-[240px]"
                      inputClassName="h-9.5 text-[16px] sm:text-[13px]"
                    />
                  ) : (
                    <input
                      id="invoice-discount-value"
                      type="number"
                      min="0"
                      max={100}
                      step="0.5"
                      value={discountValue}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      placeholder="Ex: 10 (%)"
                      className="h-9.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:max-w-[220px] sm:text-[13px]"
                    />
                  )}
                  {discountType === "percent" && (
                    <div className="flex items-center gap-1.5">
                      {[5, 10, 15].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscountValue(String(pct))}
                          className="rounded-full bg-[#EFEFF2] px-2.5 py-1 text-[11.5px] font-medium text-[#374151] hover:bg-[#E5E7EB] cursor-pointer"
                        >
                          {pct} %
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {!isEditing && (
              <div className="mb-5 rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-4">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-medium text-[#111827]">
                      Le client a déjà versé un acompte
                    </p>
                    <p className="text-[12px] text-[#717784]">
                      Ex : 50 000 FCFA payés à la livraison sur 100 000 FCFA.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={hasDeposit}
                    onChange={(e) => setHasDeposit(e.target.checked)}
                    className="h-4 w-4 accent-[#111111]"
                  />
                </label>

                {hasDeposit && (
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#EAECEF] pt-4 sm:grid-cols-2">
                    <div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="deposit-amount"
                          className="block text-[12px] font-medium text-[#374151]"
                        >
                          Montant acompte ({currencySymbol})
                        </label>
                        {totals.total > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDepositAmount(
                                String(Math.round(totals.total / 2))
                              )
                            }
                            className="rounded-full bg-[#EFEFF2] px-2 py-0.5 text-[11px] font-medium text-[#374151] hover:bg-[#E5E7EB] cursor-pointer"
                          >
                            50 %
                          </button>
                        )}
                      </div>
                      <MoneyInput
                        id="deposit-amount"
                        value={depositAmount}
                        currencySymbol={currencySymbol}
                        enterKeyHint="done"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        onValueChange={(raw) => setDepositAmount(raw)}
                        placeholder="Ex: 50 000"
                        wrapperClassName="mt-1.5"
                        inputClassName="h-9.5 text-[16px] sm:text-[13.5px]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="deposit-method"
                        className="block text-[12px] font-medium text-[#374151]"
                      >
                        Moyen de paiement
                      </label>
                      <select
                        id="deposit-method"
                        value={depositMethod}
                        onChange={(e) =>
                          setDepositMethod(e.target.value as PaymentMethod)
                        }
                        className="mt-1.5 h-9.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[13px] text-[#111827] focus:border-[#111827]/40 focus:outline-none"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#374151] sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={depositDelivered}
                        onChange={(e) => setDepositDelivered(e.target.checked)}
                        className="h-4 w-4 accent-[#111111]"
                      />
                      Commande déjà livrée au client (statut{" "}
                      <strong className="font-medium text-[#111827]">
                        {cleanDeposit >= totals.total && totals.total > 0
                          ? "Payé Livré"
                          : "Acompte · Livré"}
                      </strong>
                      )
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5 text-[13.5px]">
              <div className="flex items-center justify-between text-[#6B7280]">
                <span>Sous-total HT</span>
                <span className="font-medium text-[#111827] tabular-nums">
                  {formatMoney(totals.subtotal, currency)}
                </span>
              </div>
              {totals.discountTotal > 0 && (
                <div className="flex items-center justify-between text-[#15803D]">
                  <span>
                    Remise{" "}
                    {totals.discountType === "percent"
                      ? `(${totals.discountValue} %)`
                      : "(fixe)"}
                  </span>
                  <span className="font-medium tabular-nums">
                    - {formatMoney(totals.discountTotal, currency)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#6B7280]">
                <span>TVA ({activeTaxRate} %)</span>
                <span className="font-medium text-[#111827] tabular-nums">
                  {formatMoney(totals.taxAmount, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#EFEFF2] pt-3 text-[16.5px] font-bold text-[#111827]">
                <span>Total TTC</span>
                <span className="tabular-nums">
                  {formatMoney(totals.total, currency)}
                </span>
              </div>
              {cleanDeposit > 0 && (
                <>
                  <div className="flex items-center justify-between text-[#15803D]">
                    <span>Acompte reçu</span>
                    <span className="font-semibold tabular-nums">
                      - {formatMoney(cleanDeposit, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[15px] font-bold text-[#C2410C]">
                    <span>Reste à payer</span>
                    <span className="tabular-nums">
                      {formatMoney(previewRemaining, currency)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Boutons Desktop & Tablette (sur mobile ils sont épinglés dans la barre fixe en bas) */}
            <div className="mt-6 hidden items-center justify-end gap-2.5 sm:flex">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitInvoice("draft")}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[13px] font-medium text-[#111827] transition-all duration-150 hover:bg-[#F9FAFB] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4 text-[#6B7280]" />
                Sauvegarder comme brouillon
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                onPointerDown={() => setSaveCtaPressed(true)}
                onPointerUp={() => setSaveCtaPressed(false)}
                onPointerCancel={() => setSaveCtaPressed(false)}
                onPointerLeave={() => setSaveCtaPressed(false)}
                onClick={() => setSaveCtaTap((c) => c + 1)}
                className={cn(
                  "relative inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(17,24,39,0.18)] transition-all duration-150 hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-80 cursor-pointer",
                  saveCtaPressed && !isSubmitting && "scale-[0.96] bg-[#1F2937]"
                )}
              >
                {saveCtaTap > 0 && !isSubmitting && (
                  <span
                    key={saveCtaTap}
                    aria-hidden="true"
                    style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                    className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
                  />
                )}
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enregistrement…
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4 stroke-[2.25]" />
                    Enregistrer
                  </>
                )}
              </button>
            </div>
          </Card>
        </div>

        {/* Colonne droite : Aperçu live sur desktop */}
        {showPreview && (
          <div className="hidden xl:col-span-5 xl:block">
            <div className="sticky top-24">{previewSheet}</div>
          </div>
        )}

        {/* Barre CTA fixe professionnelle sur Mobile (< sm) : toujours accessible sous le pouce */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E7EB] bg-white/95 px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(17,24,39,0.08)] backdrop-blur-md sm:hidden">
          <div className="mb-2.5 flex items-center justify-between text-[12.5px]">
            <span className="font-medium text-[#6B7280]">
              {cleanDeposit > 0 ? "Reste à payer" : "Total TTC"}
            </span>
            <span className="text-[15px] font-bold text-[#111827] tabular-nums">
              {formatMoney(cleanDeposit > 0 ? previewRemaining : totals.total, currency)}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void submitInvoice("draft")}
              className="col-span-2 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 text-[13px] font-medium text-[#374151] transition-all duration-150 active:scale-[0.96] active:bg-[#F3F4F6] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4 text-[#6B7280]" />
              Brouillon
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              onPointerDown={() => setSaveCtaPressed(true)}
              onPointerUp={() => setSaveCtaPressed(false)}
              onPointerCancel={() => setSaveCtaPressed(false)}
              onPointerLeave={() => setSaveCtaPressed(false)}
              onClick={() => setSaveCtaTap((c) => c + 1)}
              className={cn(
                "relative col-span-3 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(17,24,39,0.22)] transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-80 cursor-pointer",
                saveCtaPressed && !isSubmitting && "scale-[0.96] bg-[#1F2937]"
              )}
            >
              {saveCtaTap > 0 && !isSubmitting && (
                <span
                  key={`mob-${saveCtaTap}`}
                  aria-hidden="true"
                  style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                  className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
                />
              )}
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Enregistrement…
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 stroke-[2.3]" />
                  Enregistrer
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Modale d'aperçu plein écran sur mobile / tablette */}
      {mobilePreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu de la facture"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px] xl:hidden"
          onClick={() => setMobilePreviewOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-soft-fade max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-2xl bg-[#FAFAFA] p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[13px] font-semibold text-[#111827]">
                Aperçu temps réel
              </span>
              <button
                type="button"
                onClick={() => setMobilePreviewOpen(false)}
                aria-label="Fermer l'aperçu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] hover:bg-white hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewSheet}
          </div>
        </div>
      )}
    </div>
  );
}
