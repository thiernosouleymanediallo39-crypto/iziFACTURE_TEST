"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { Package, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MoneyInput } from "@/components/ui/money-input";
import {
  NotionPackageIcon,
  NotionSearchIcon,
} from "@/components/ui/notion-icons";
import {
  PRODUCT_JUMP_EVENT,
  type ProductJumpDetail,
} from "@/components/layout/global-search";
import { useGlobalSearch } from "@/components/layout/search-context";
import {
  useMockStore,
  type RememberedProduct,
} from "@/lib/mock-store";
import { getCurrencySymbol } from "@/lib/currencies";
import { formatMoney } from "@/lib/money";
import {
  rankBySearch,
  scorePrimaryField,
  scoreSecondaryField,
} from "@/lib/search-rank";
import { cn } from "@/lib/utils";

const UNIT_PRESETS = [
  "Unité",
  "Forfait",
  "Jour",
  "Heure",
  "Sac",
  "Carton",
  "Kg",
  "Lot",
];

interface ProductFormState {
  description: string;
  lastUnitPrice: string;
  unit: string;
}

const EMPTY_PRODUCT_FORM: ProductFormState = {
  description: "",
  lastUnitPrice: "",
  unit: "Unité",
};

function MobileProductCard({
  product,
  currency,
  highlighted,
  onEdit,
  onDelete,
}: {
  product: RememberedProduct;
  currency: string;
  highlighted?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [tapCount, setTapCount] = useState(0);
  const [pressed, setPressed] = useState(false);

  return (
    <div
      id={`product-card-${product.id}`}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onClick={() => setTapCount((c) => c + 1)}
      className={cn(
        "relative select-none rounded-xl border bg-white p-4 transition-all duration-150",
        highlighted
          ? "border-[#111111]/40 bg-[#F9FAFB] ring-2 ring-[#111827]/12"
          : "border-[#EAECEF]",
        pressed && "scale-[0.985] bg-[#FAFAFB]"
      )}
    >
      {tapCount > 0 && (
        <span
          key={tapCount}
          aria-hidden="true"
          style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
          className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[#111827]">
            {product.description}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11px] font-medium text-[#525866]">
              {product.unit || "Unité"}
            </span>
            <span className="text-[11.5px] text-[#717784] tabular-nums">
              Utilisé {product.usageCount}×
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            aria-label={`Modifier ${product.description}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#4B5563] transition-all active:scale-90 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            aria-label={`Supprimer ${product.description}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#C81E1E] transition-all active:scale-90 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#F3F4F6] pt-2.5 text-[12.5px]">
        <span className="text-[#6B7280]">Prix unitaire HT</span>
        <span className="text-[14px] font-semibold text-[#111827] tabular-nums">
          {formatMoney(product.lastUnitPrice, currency)}
        </span>
      </div>
    </div>
  );
}

export function ProductsPageClient() {
  const {
    savedProducts,
    company,
    addProduct,
    updateProduct,
    removeRememberedProduct,
  } = useMockStore();
  const currency = company.currency;
  const currencySymbol = getCurrencySymbol(currency);

  const { query: globalQuery } = useGlobalSearch();
  const [query, setQuery] = useState("");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchTapCount, setSearchTapCount] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  // Écoute les sélections depuis la barre de recherche du haut sur la page Produits
  useEffect(() => {
    let clearTimer: number | undefined;
    const handleJump = (event: Event) => {
      const detail = (event as CustomEvent<ProductJumpDetail>).detail;
      if (!detail?.productId) return;

      setQuery("");
      setHighlightedId(detail.productId);
      window.setTimeout(() => {
        const row = document.getElementById(`product-row-${detail.productId}`);
        const card = document.getElementById(
          `product-card-${detail.productId}`
        );
        const target =
          row && row.offsetParent !== null ? row : card ?? row;
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 40);

      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => setHighlightedId(null), 1800);
    };

    window.addEventListener(PRODUCT_JUMP_EVENT, handleJump);
    return () => {
      window.removeEventListener(PRODUCT_JUMP_EVENT, handleJump);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, []);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<RememberedProduct | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [productToDelete, setProductToDelete] =
    useState<RememberedProduct | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [modalOpen]);

  const effectiveQuery = query.trim() ? query : globalQuery;

  const filteredProducts = useMemo(() => {
    const sorted = [...savedProducts].sort(
      (a, b) => b.lastUsedAt - a.lastUsedAt
    );
    return rankBySearch(sorted, effectiveQuery, (p, q) =>
      Math.max(
        scorePrimaryField(p.description, q),
        scoreSecondaryField(p.unit ?? "", q)
      )
    );
  }, [savedProducts, effectiveQuery]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: RememberedProduct) => {
    setEditingProduct(product);
    setForm({
      description: product.description,
      lastUnitPrice:
        product.lastUnitPrice > 0 ? String(product.lastUnitPrice) : "",
      unit: product.unit || "Unité",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);

    if (!form.description.trim()) {
      setFormError("Le nom du produit ou de la prestation est obligatoire.");
      return;
    }

    const payload = {
      description: form.description.trim(),
      lastUnitPrice: Math.max(0, Math.round(Number(form.lastUnitPrice) || 0)),
      unit: form.unit.trim() || "Unité",
    };

    setIsSaving(true);
    try {
      if (editingProduct) {
        const res = await updateProduct(editingProduct.id, payload);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
      } else {
        const res = await addProduct(payload);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
      }
      setModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="animate-soft-fade space-y-6">
      {/* En-tête */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
            Produits &amp; Prestations
          </h1>
          <p className="mt-1 text-[13px] text-[#717784]">
            {savedProducts.length}{" "}
            {savedProducts.length > 1
              ? "produits mémorisés"
              : "produit mémorisé"}{" "}
            — proposés automatiquement lors de la saisie de vos factures.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.97] sm:h-9.5 sm:w-fit sm:text-[13px] cursor-pointer"
        >
          <Plus className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
          Ajouter un produit
        </button>
      </div>

      {/* Carte Catalogue */}
      <Card className="overflow-hidden border-[#E5E7EB] bg-white shadow-none">
        <div className="flex flex-col gap-3 border-b border-[#EFEFF2] px-4.5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[13.5px] font-medium text-[#111827]">
            Catalogue mémorisé
          </p>

          <div
            onClick={() => {
              setSearchTapCount((c) => c + 1);
              searchRef.current?.focus();
            }}
            className={cn(
              "group relative flex w-full items-center rounded-xl transition-all duration-200 ease-out sm:w-[270px]",
              searchFocused &&
                "sm:w-[310px] ring-2 ring-[#111827]/12 shadow-[0_2px_10px_rgba(17,24,39,0.06)]"
            )}
          >
            <span
              key={
                searchTapCount > 0
                  ? `prod-search-${searchTapCount}`
                  : "prod-search-idle"
              }
              className={cn(
                "pointer-events-none absolute left-1.5 z-10 flex h-6.5 w-6.5 items-center justify-center rounded-lg transition-all duration-200",
                searchFocused
                  ? "bg-[#111111] text-white"
                  : "bg-[#EFEFF2] text-[#6B7280]"
              )}
            >
              <span
                className={cn(
                  "inline-flex transition-transform duration-200",
                  searchFocused ? "scale-[1.24]" : "scale-100",
                  searchFocused && searchTapCount > 0 && "animate-loupe-zoom"
                )}
              >
                <NotionSearchIcon className="h-3.5 w-3.5" />
              </span>
            </span>

            <input
              ref={searchRef}
              type="text"
              value={query}
              onFocus={() => {
                setSearchFocused(true);
                setSearchTapCount((c) => c + 1);
              }}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un produit..."
              aria-label="Rechercher un produit"
              className={cn(
                "h-9.5 w-full rounded-xl border pl-10 pr-8 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] transition-all focus:outline-none",
                searchFocused
                  ? "border-[#111827]/30 bg-white"
                  : "border-[#E5E7EB] bg-[#F8F9FA] hover:border-[#D1D5DB] hover:bg-white"
              )}
            />

            {query && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery("");
                  searchRef.current?.focus();
                }}
                aria-label="Effacer la recherche"
                className="absolute right-2 inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] text-[#6B7280]">
              <NotionPackageIcon className="h-5.5 w-5.5" />
            </span>
            <p className="mt-3.5 text-[14.5px] font-medium text-[#111827]">
              Aucun produit trouvé
            </p>
            <p className="mt-1 text-[13px] text-[#717784]">
              Ajoutez un produit ou saisissez-en un directement dans une
              facture.
            </p>
          </div>
        ) : (
          <>
            {/* Tableau Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#EFEFF2] text-[12.5px] font-medium text-[#6B7280]">
                    <th className="py-3.5 pl-6 pr-4 font-medium">
                      Produit / Prestation
                    </th>
                    <th className="px-4 py-3.5 font-medium">Unité</th>
                    <th className="px-4 py-3.5 text-right font-medium">
                      Prix unitaire HT
                    </th>
                    <th className="px-4 py-3.5 text-center font-medium">
                      Utilisations
                    </th>
                    <th className="py-3.5 pl-4 pr-6 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F2F5] text-[13.5px]">
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      id={`product-row-${product.id}`}
                      className={cn(
                        "transition-colors duration-200 hover:bg-[#FAFAFB]",
                        highlightedId === product.id &&
                          "bg-[#FEF9C3]/45 ring-1 ring-inset ring-[#111827]/15"
                      )}
                    >
                      <td className="py-4 pl-6 pr-4 font-medium text-[#111827]">
                        {product.description}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[12px] font-medium text-[#525866]">
                          {product.unit || "Unité"}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                        {formatMoney(product.lastUnitPrice, currency)}
                      </td>
                      <td className="px-4 py-4 text-center text-[#6B7280] tabular-nums whitespace-nowrap">
                        {product.usageCount}×
                      </td>
                      <td className="py-4 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] font-medium text-[#374151] transition-all hover:bg-[#F9FAFB] active:scale-95 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#6B7280]" />
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => setProductToDelete(product)}
                            aria-label={`Supprimer ${product.description}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#C81E1E] transition-all hover:bg-[#FEF2F2] active:scale-90 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cartes tactiles Mobile */}
            <div className="space-y-3 bg-[#FAFAFA]/70 p-3.5 md:hidden">
              {filteredProducts.map((product) => (
                <MobileProductCard
                  key={product.id}
                  product={product}
                  currency={currency}
                  highlighted={highlightedId === product.id}
                  onEdit={() => openEditModal(product)}
                  onDelete={() => setProductToDelete(product)}
                />
              ))}
            </div>
          </>
        )}
      </Card>

      {/* Bottom-Sheet Mobile / Modale Desktop : Ajouter ou Modifier un produit */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[#E5E7EB] bg-white shadow-[0_20px_50px_rgba(17,24,39,0.22)] sm:max-w-[460px] sm:rounded-2xl sm:border"
          >
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[#E5E7EB]" />
            </div>

            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#F1F2F5] px-5 pt-3 pb-4 sm:px-6 sm:pt-5">
              <div>
                <h2
                  id="product-modal-title"
                  className="text-[16.5px] font-semibold text-[#111827]"
                >
                  {editingProduct ? "Modifier le produit" : "Nouveau produit"}
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#717784]">
                  Sera proposé automatiquement dans vos prochaines factures.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8F9FA] text-[#6B7280] hover:bg-[#EFEFF2] hover:text-[#111827] active:scale-90 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              autoComplete="off"
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
                {formError && (
                  <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                    {formError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="prod-desc"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Nom du produit / prestation{" "}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <div className="relative mt-1.5">
                    <Package className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      id="prod-desc"
                      type="text"
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Ex: Sac de riz parfumé 50kg"
                      className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-white pl-9.5 pr-3.5 text-[16px] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prod-price"
                      className="block text-[12.5px] font-medium text-[#374151]"
                    >
                      Prix unitaire HT ({currencySymbol})
                    </label>
                    <div className="relative mt-1.5">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                      <MoneyInput
                        id="prod-price"
                        value={form.lastUnitPrice}
                        currencySymbol={currencySymbol}
                        onValueChange={(raw) =>
                          setForm((prev) => ({
                            ...prev,
                            lastUnitPrice: raw,
                          }))
                        }
                        placeholder="Ex: 22 000"
                        inputClassName="h-11 rounded-xl pl-9.5 text-[16px] font-normal sm:h-10 sm:text-[13.5px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="prod-unit"
                      className="block text-[12.5px] font-medium text-[#374151]"
                    >
                      Unité
                    </label>
                    <select
                      id="prod-unit"
                      value={form.unit}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, unit: e.target.value }))
                      }
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/45 focus:outline-none sm:h-10 sm:text-[13.5px]"
                    >
                      {UNIT_PRESETS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-[#F1F2F5] bg-[#FAFAFA] px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-end sm:bg-white sm:px-6 sm:py-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-4 text-[13.5px] font-medium text-[#374151] transition-all hover:bg-[#F9FAFB] active:scale-[0.97] sm:h-9.5 sm:rounded-lg sm:text-[13px] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-[13.5px] font-medium text-white transition-all hover:bg-[#27272A] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-75 sm:h-9.5 sm:rounded-lg sm:text-[13px] cursor-pointer"
                >
                  {isSaving ? "Enregistrement…" : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title={`Supprimer « ${productToDelete?.description ?? ""} » ?`}
        description="Ce produit ne sera plus proposé automatiquement dans les suggestions de factures."
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (productToDelete) void removeRememberedProduct(productToDelete.id);
          setProductToDelete(null);
        }}
        onCancel={() => setProductToDelete(null)}
      />
    </div>
  );
}
