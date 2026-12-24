"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  Building2,
  Camera,
  Check,
  CreditCard,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGlobalSearch } from "@/components/layout/search-context";
import { CurrencyPicker } from "@/components/settings/currency-picker";
import { useMockStore, type CompanySettings } from "@/lib/mock-store";
import {
  SETTINGS_JUMP_EVENT,
  type SettingsJumpDetail,
} from "@/lib/settings-search-index";
import { cn } from "@/lib/utils";

const LEGAL_FORMS = ["SARL", "SUARL", "EI", "SAS", "SA", "GIE", "Autre"];
const COUNTRIES = [
  "Sénégal",
  "Guinée",
  "Gambie",
  "Côte d'Ivoire",
  "Mali",
  "Burkina Faso",
  "Bénin",
  "Togo",
  "Niger",
  "Guinée-Bissau",
  "Mauritanie",
  "Cap-Vert",
  "Cameroun",
  "Gabon",
  "Congo",
  "RD Congo",
  "Tchad",
  "Maroc",
  "Tunisie",
  "Algérie",
  "France",
  "Belgique",
  "Suisse",
  "Canada",
  "États-Unis",
  "Royaume-Uni",
  "Autre",
];
const TAX_ID_LABELS = ["NINEA", "NCC", "IFU", "NIF", "NIU", "N° Fiscal"];
const MAX_RAW_PHOTO_BYTES = 8 * 1024 * 1024; // 8 Mo avant redimensionnement auto (photos smartphone)

/**
 * Redimensionne l'image côté navigateur avant stockage (PNG/JPEG/WEBP uniquement,
 * pas de SVG pour éviter tout risque XSS).
 */
function resizeLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format d'image invalide."));
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png", 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsClient() {
  const { hydrated, company, updateCompanySettings } = useMockStore();

  if (!hydrated) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-44 rounded-lg" />
        <Card className="border-[#E5E7EB] bg-white p-6 shadow-none">
          <div className="space-y-4">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </Card>
      </div>
    );
  }

  return (
    <SettingsFormInner
      key={company.name + company.taxId + (company.logoDataUrl ? "logo" : "nologo")}
      initialCompany={company}
      onSave={updateCompanySettings}
    />
  );
}

function SettingsFormInner({
  initialCompany,
  onSave,
}: {
  initialCompany: CompanySettings;
  onSave: (
    next: CompanySettings
  ) => Promise<
    { ok: true; company: CompanySettings } | { ok: false; error: string }
  >;
}) {
  const { settingsTab: activeTab, setSettingsTab: setActiveTab } =
    useGlobalSearch();
  const [form, setForm] = useState<CompanySettings>(initialCompany);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoProcessing, setLogoProcessing] = useState(false);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [saveTap, setSaveTap] = useState(0);
  const [savePressed, setSavePressed] = useState(false);

  // Écoute les sauts depuis la barre de recherche Paramètres (change d'onglet, scrolle & focus)
  useEffect(() => {
    const handleJump = (event: Event) => {
      const custom = event as CustomEvent<SettingsJumpDetail>;
      const detail = custom.detail;
      if (!detail) return;

      setActiveTab(detail.tab);
      window.setTimeout(() => {
        const el = document.getElementById(detail.targetId);
        if (!el) return;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLButtonElement
        ) {
          el.focus();
        } else {
          const innerFocusable = el.querySelector<HTMLElement>(
            "button, input, select, textarea"
          );
          innerFocusable?.focus();
        }
        el.classList.remove("animate-card-contour");
        void el.offsetWidth;
        el.classList.add("animate-card-contour");
      }, 60);
    };

    window.addEventListener(SETTINGS_JUMP_EVENT, handleJump);
    return () => window.removeEventListener(SETTINGS_JUMP_EVENT, handleJump);
  }, [setActiveTab]);

  const patch = (partial: Partial<CompanySettings>) => {
    setForm((prev) => ({ ...prev, ...partial }));
  };

  const processLogoFile = async (file: File) => {
    setLogoError(null);

    const isSvg =
      file.type === "image/svg+xml" ||
      file.name.toLowerCase().endsWith(".svg");
    if (isSvg) {
      setLogoError(
        "Le format SVG n'est pas autorisé pour des raisons de sécurité. Utilisez PNG, JPEG ou WEBP."
      );
      return;
    }

    if (!file.type.startsWith("image/")) {
      setLogoError("Veuillez choisir un fichier image (PNG, JPEG ou WEBP).");
      return;
    }

    if (file.size > MAX_RAW_PHOTO_BYTES) {
      setLogoError("L'image sélectionnée est trop lourde (8 Mo maximum).");
      return;
    }

    setLogoProcessing(true);
    try {
      const dataUrl = await resizeLogoFile(file);
      const nextSettings: CompanySettings = { ...form, logoDataUrl: dataUrl };
      setForm(nextSettings);
      // Sauvegarde immédiate dans Supabase Storage pour que le logo soit conservé
      const res = await onSave(nextSettings);
      if (res.ok) {
        setForm(res.company);
      }
    } catch {
      setLogoError("Impossible de charger cette image. Essayez en PNG ou JPEG.");
    } finally {
      setLogoProcessing(false);
    }
  };

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processLogoFile(file);
  };

  const handleLogoDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingLogo(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processLogoFile(file);
  };

  const handleRemoveLogo = async () => {
    const nextSettings: CompanySettings = { ...form, logoDataUrl: null };
    setForm(nextSettings);
    const res = await onSave(nextSettings);
    if (res.ok) {
      setForm(res.company);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveTap((c) => c + 1);
    const res = await onSave(form);
    if (res.ok) {
      setForm(res.company);
    }
  };

  return (
    <div className="animate-soft-fade space-y-6 pb-24 sm:pb-0">
      {/* En-tête */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111827] sm:text-[24px]">
            Paramètres
          </h1>
          <p className="mt-1 text-[13px] text-[#717784]">
            Identité légale, logo, coordonnées Wave / Orange Money et règles de
            facturation.
          </p>
        </div>

        {/* Bouton Enregistrer Desktop */}
        <button
          type="submit"
          form="izifacture-settings-form"
          onPointerDown={() => setSavePressed(true)}
          onPointerUp={() => setSavePressed(false)}
          onPointerCancel={() => setSavePressed(false)}
          onPointerLeave={() => setSavePressed(false)}
          className={cn(
            "relative hidden h-9.5 items-center gap-2 rounded-lg bg-[#111111] px-4 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(17,24,39,0.16)] transition-all duration-150 hover:bg-[#27272A] sm:inline-flex cursor-pointer",
            savePressed && "scale-[0.96]"
          )}
        >
          {saveTap > 0 && (
            <span
              key={saveTap}
              aria-hidden="true"
              style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
              className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-lg"
            />
          )}
          <Check className="h-4 w-4 stroke-[2.25]" />
          Enregistrer
        </button>
      </div>

      {/* Onglets segmentés épurés */}
      <div
        role="tablist"
        aria-label="Sections des paramètres"
        className="grid grid-cols-3 gap-1 rounded-xl border border-[#EAECEF] bg-[#F3F4F6] p-1 sm:inline-grid sm:w-auto"
      >
        {(
          [
            { key: "company", label: "Entreprise", icon: Building2 },
            { key: "payments", label: "Wave / OM", icon: CreditCard },
            { key: "invoicing", label: "TVA & Facture", icon: FileSpreadsheet },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-all duration-150 sm:px-4 sm:text-[13px] cursor-pointer",
                active
                  ? "bg-white text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
                  : "text-[#6B7280] hover:text-[#111827]"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form
        id="izifacture-settings-form"
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        {/* ONGLET 1 : ENTREPRISE, LOGO & NINEA/RCCM */}
        {activeTab === "company" && (
          <div className="space-y-5">
            {/* Carte Logo interactive : clic direct, glisser-déposer et scan photo mobile */}
            <Card
              id="section-company-logo"
              className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#111827]">
                    Logo de l&apos;entreprise
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#717784]">
                    Affiché sur vos factures et exports PDF (PNG, JPEG ou WEBP ·
                    optimisé automatiquement).
                  </p>
                </div>
                {form.logoDataUrl && (
                  <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#E6F7ED] px-2.5 py-0.5 text-[11.5px] font-medium text-[#15803D]">
                    <Check className="h-3 w-3" />
                    Logo actif
                  </span>
                )}
              </div>

              {/* Inputs natifs fiables sur iOS Safari, Android Chrome et Desktop */}
              <input
                id="logo-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                className="sr-only"
              />
              <input
                id="logo-camera-input"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleLogoChange}
                className="sr-only"
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingLogo(true);
                }}
                onDragLeave={() => setIsDraggingLogo(false)}
                onDrop={handleLogoDrop}
                className={cn(
                  "mt-4 flex flex-col gap-4 rounded-xl border border-dashed p-4 transition-all duration-150 sm:flex-row sm:items-center",
                  isDraggingLogo
                    ? "border-[#111111] bg-[#F3F4F6]"
                    : "border-[#D8DCE3] bg-[#FAFAFA]/80 hover:border-[#9CA3AF]"
                )}
              >
                {/* Zone cliquable du logo */}
                <label
                  htmlFor="logo-file-input"
                  title="Cliquez pour importer un logo"
                  className="group relative flex h-22 w-22 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-all duration-150 hover:border-[#111111]/40 active:scale-95"
                >
                  {logoProcessing ? (
                    <Loader2 className="h-6 w-6 animate-spin text-[#6B7280]" />
                  ) : form.logoDataUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={form.logoDataUrl}
                        alt="Logo de l'entreprise"
                        className="h-full w-full object-contain p-2"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                        Changer
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-[#9CA3AF] transition-colors group-hover:text-[#111827]">
                      <ImagePlus className="h-6 w-6" />
                      <span className="text-[10px] font-medium">Logo</span>
                    </div>
                  )}
                </label>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="logo-file-input"
                      className="inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 text-[13px] font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:scale-[0.97]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {form.logoDataUrl
                        ? "Changer le logo"
                        : "Importer un logo"}
                    </label>

                    <label
                      htmlFor="logo-camera-input"
                      className="inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-[13px] font-medium text-[#111827] transition-all duration-150 hover:border-[#D1D5DB] hover:bg-[#F9FAFB] active:scale-[0.97]"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#4B5563]" />
                      Scanner / Photo
                    </label>

                    {form.logoDataUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 text-[12.5px] font-medium text-[#C81E1E] transition-all hover:bg-[#FEF2F2] active:scale-[0.97] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Retirer
                      </button>
                    )}
                  </div>

                  <p className="text-[12px] text-[#717784]">
                    Cliquez sur le cadre, glissez-déposez votre image ou prenez
                    une photo depuis votre téléphone. Enregistrement automatique.
                  </p>

                  {logoError && (
                    <p className="text-[12px] font-medium text-[#B91C1C]">
                      {logoError}
                    </p>
                  )}
                </div>
              </div>
            </Card>

            {/* Carte Identité & Coordonnées */}
            <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
              <h2 className="text-[15px] font-semibold text-[#111827]">
                Informations générales
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#717784]">
                Ces informations apparaissent comme émetteur sur toutes vos
                factures.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="company-name"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Raison sociale / Nom commercial{" "}
                    <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="company-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => patch({ name: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company-legal"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Forme juridique
                  </label>
                  <select
                    id="company-legal"
                    value={form.legalForm}
                    onChange={(e) => patch({ legalForm: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  >
                    {LEGAL_FORMS.map((lf) => (
                      <option key={lf} value={lf}>
                        {lf}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="company-email"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Email professionnel
                  </label>
                  <input
                    id="company-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => patch({ email: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company-phone"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Téléphone
                  </label>
                  <input
                    id="company-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => patch({ phone: e.target.value })}
                    placeholder="+221 77 123 45 67"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="company-address"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Adresse
                  </label>
                  <input
                    id="company-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => patch({ address: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company-city"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Ville
                  </label>
                  <input
                    id="company-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => patch({ city: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company-country"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Pays
                  </label>
                  <select
                    id="company-country"
                    value={form.country}
                    onChange={(e) => patch({ country: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  >
                    {COUNTRIES.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>

            {/* Carte Identifiants fiscaux NINEA / RCCM */}
            <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
              <h2 className="text-[15px] font-semibold text-[#111827]">
                Mentions légales (NINEA / RCCM)
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#717784]">
                Mentions obligatoires sur vos factures conformes UEMOA / CEMAC.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="company-tax-label"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Type d&apos;identifiant fiscal
                  </label>
                  <select
                    id="company-tax-label"
                    value={form.taxIdLabel}
                    onChange={(e) => patch({ taxIdLabel: e.target.value })}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  >
                    {TAX_ID_LABELS.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="company-tax-id"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Numéro {form.taxIdLabel}
                  </label>
                  <input
                    id="company-tax-id"
                    type="text"
                    value={form.taxId}
                    onChange={(e) => patch({ taxId: e.target.value })}
                    placeholder="Ex: 008492174 2G3"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="company-rccm"
                    className="block text-[12.5px] font-medium text-[#374151]"
                  >
                    Numéro RCCM
                  </label>
                  <input
                    id="company-rccm"
                    type="text"
                    value={form.rccm}
                    onChange={(e) => patch({ rccm: e.target.value })}
                    placeholder="Ex: SN-DKR-2023-B-14820"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* ONGLET 2 : WAVE, ORANGE MONEY & BANQUE */}
        {activeTab === "payments" && (
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
            <h2 className="text-[15px] font-semibold text-[#111827]">
              Coordonnées d&apos;encaissement
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#717784]">
              Indiquez vos numéros Mobile Money et votre RIB. Ils sont repris
              sur vos factures PDF et dans vos messages WhatsApp.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pay-wave"
                  className="flex items-center gap-2 text-[12.5px] font-medium text-[#374151]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#1BA8F0]" />
                  Numéro Wave
                </label>
                <input
                  id="pay-wave"
                  type="tel"
                  value={form.waveNumber}
                  onChange={(e) => patch({ waveNumber: e.target.value })}
                  placeholder="+221 77 123 45 67"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-om"
                  className="flex items-center gap-2 text-[12.5px] font-medium text-[#374151]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#F97316]" />
                  Numéro Orange Money
                </label>
                <input
                  id="pay-om"
                  type="tel"
                  value={form.orangeMoneyNumber}
                  onChange={(e) => patch({ orangeMoneyNumber: e.target.value })}
                  placeholder="+221 77 123 45 67"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-free"
                  className="flex items-center gap-2 text-[12.5px] font-medium text-[#374151]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
                  Free Money / MTN / Moov{" "}
                  <span className="font-normal text-[#9CA3AF]">(optionnel)</span>
                </label>
                <input
                  id="pay-free"
                  type="tel"
                  value={form.freeMoneyNumber}
                  onChange={(e) => patch({ freeMoneyNumber: e.target.value })}
                  placeholder="+221 76 ..."
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-bank"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Banque / RIB / IBAN
                </label>
                <input
                  id="pay-bank"
                  type="text"
                  value={form.bankDetails}
                  onChange={(e) => patch({ bankDetails: e.target.value })}
                  placeholder="Ex: CBAO Sénégal · Compte 01234..."
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>
            </div>

            {/* Aperçu en direct du bloc paiement */}
            <div className="mt-6 rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF]">
                Aperçu sur vos factures &amp; PDF
              </p>
              <div className="mt-2.5 space-y-1 text-[12.5px] text-[#374151]">
                {form.waveNumber && (
                  <p>
                    <strong className="font-semibold text-[#111827]">
                      Wave :
                    </strong>{" "}
                    <span className="tabular-nums">{form.waveNumber}</span>
                  </p>
                )}
                {form.orangeMoneyNumber && (
                  <p>
                    <strong className="font-semibold text-[#111827]">
                      Orange Money :
                    </strong>{" "}
                    <span className="tabular-nums">
                      {form.orangeMoneyNumber}
                    </span>
                  </p>
                )}
                {form.freeMoneyNumber && (
                  <p>
                    <strong className="font-semibold text-[#111827]">
                      Mobile Money :
                    </strong>{" "}
                    <span className="tabular-nums">{form.freeMoneyNumber}</span>
                  </p>
                )}
                {form.bankDetails && (
                  <p>
                    <strong className="font-semibold text-[#111827]">
                      Virement bancaire :
                    </strong>{" "}
                    {form.bankDetails}
                  </p>
                )}
                {!form.waveNumber &&
                  !form.orangeMoneyNumber &&
                  !form.freeMoneyNumber &&
                  !form.bankDetails && (
                    <p className="text-[#9CA3AF]">
                      Aucun moyen de paiement renseigné pour le moment.
                    </p>
                  )}
              </div>
            </div>
          </Card>
        )}

        {/* ONGLET 3 : FACTURATION & TVA */}
        {activeTab === "invoicing" && (
          <Card className="border-[#E5E7EB] bg-white p-5 shadow-none sm:p-6">
            <h2 className="text-[15px] font-semibold text-[#111827]">
              Règles de facturation &amp; TVA
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#717784]">
              Ces réglages pré-remplissent automatiquement vos nouvelles
              factures.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div id="section-inv-currency" className="rounded-lg">
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#374151]">
                  Devise de facturation
                </label>
                <CurrencyPicker
                  value={form.currency}
                  onChange={(code) => patch({ currency: code })}
                />
              </div>

              <div>
                <label
                  htmlFor="inv-prefix"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Préfixe des numéros de facture
                </label>
                <input
                  id="inv-prefix"
                  type="text"
                  maxLength={8}
                  value={form.invoicePrefix}
                  onChange={(e) =>
                    patch({ invoicePrefix: e.target.value.toUpperCase() })
                  }
                  placeholder="FAC"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] font-medium uppercase text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
                <p className="mt-1 text-[11.5px] text-[#717784] tabular-nums">
                  Exemple : {(form.invoicePrefix || "FAC").trim()}-2026-0007
                </p>
              </div>

              <div>
                <label
                  htmlFor="inv-tva"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Taux de TVA par défaut (%)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="inv-tva"
                    type="number"
                    min="0"
                    max="30"
                    step="0.25"
                    value={form.defaultTaxRate}
                    onChange={(e) =>
                      patch({
                        defaultTaxRate: Math.max(
                          0,
                          Math.min(30, Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] tabular-nums focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => patch({ defaultTaxRate: 18 })}
                    className={cn(
                      "h-10 shrink-0 rounded-lg border px-3 text-[12.5px] font-medium transition-colors cursor-pointer",
                      form.defaultTaxRate === 18
                        ? "border-[#111111] bg-[#111111] text-white"
                        : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]"
                    )}
                  >
                    18 %
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ defaultTaxRate: 0 })}
                    className={cn(
                      "h-10 shrink-0 rounded-lg border px-3 text-[12.5px] font-medium transition-colors cursor-pointer",
                      form.defaultTaxRate === 0
                        ? "border-[#111111] bg-[#111111] text-white"
                        : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]"
                    )}
                  >
                    0 %
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="inv-terms"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Délai d&apos;échéance par défaut
                </label>
                <select
                  id="inv-terms"
                  value={form.defaultPaymentTermsDays}
                  onChange={(e) =>
                    patch({ defaultPaymentTermsDays: Number(e.target.value) })
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                >
                  <option value={0}>Comptant (0 jour)</option>
                  <option value={7}>7 jours</option>
                  <option value={15}>15 jours</option>
                  <option value={30}>30 jours</option>
                  <option value={45}>45 jours</option>
                  <option value={60}>60 jours</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="inv-default-notes"
                  className="block text-[12.5px] font-medium text-[#374151]"
                >
                  Note par défaut en bas de facture
                </label>
                <textarea
                  id="inv-default-notes"
                  rows={3}
                  value={form.defaultNotes}
                  onChange={(e) => patch({ defaultNotes: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[16px] text-[#111827] focus:border-[#111827]/40 focus:outline-none sm:text-[13.5px]"
                />
              </div>
            </div>
          </Card>
        )}

        {/* Barre CTA fixe sur mobile */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E7EB] bg-white/95 px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(17,24,39,0.08)] backdrop-blur-md sm:hidden">
          <button
            type="submit"
            onPointerDown={() => setSavePressed(true)}
            onPointerUp={() => setSavePressed(false)}
            onPointerCancel={() => setSavePressed(false)}
            onPointerLeave={() => setSavePressed(false)}
            className={cn(
              "relative inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(17,24,39,0.2)] transition-all duration-150 cursor-pointer",
              savePressed && "scale-[0.97]"
            )}
          >
            {saveTap > 0 && (
              <span
                key={`mob-set-${saveTap}`}
                aria-hidden="true"
                style={{ "--contour-rgb": "17, 24, 39" } as CSSProperties}
                className="animate-card-contour pointer-events-none absolute -inset-[1px] rounded-xl"
              />
            )}
            <Check className="h-4 w-4 stroke-[2.3]" />
            Enregistrer les paramètres
          </button>
        </div>
      </form>
    </div>
  );
}
