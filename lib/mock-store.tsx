"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createClientAction,
  deleteClientAction,
  updateClientAction,
} from "@/actions/clients";
import { saveCompanySettingsAction } from "@/actions/company";
import {
  cancelInvoiceAction,
  createInvoiceAction,
  deleteInvoiceAction,
  duplicateInvoiceAction,
  updateInvoiceAction,
  updateInvoiceStatusAction,
} from "@/actions/invoices";
import {
  deletePaymentAction,
  recordPaymentAction,
} from "@/actions/payments";
import {
  createProductAction,
  deleteProductAction,
  rememberProductsAction,
  updateProductAction,
} from "@/actions/products";
import { STATUS_CONFIG } from "@/components/invoices/status-badge";
import { useToast, type ToastVariant } from "@/components/ui/toast";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import { formatMoney } from "@/lib/money";
import {
  DEFAULT_COMPANY_SETTINGS,
  normalizeText,
  type ClientFormPayload,
  type ClientRecord,
  type ClientType,
  type CompanySettings,
  type InvoiceFormPayload,
  type InvoiceRecord,
  type ProductFormPayload,
  type RecordPaymentPayload,
  type RememberedProduct,
  type WorkspaceData,
} from "@/lib/types";

export type {
  ClientFormPayload,
  ClientRecord,
  ClientType,
  CompanySettings,
  InvoiceFormPayload,
  InvoiceRecord,
  ProductFormPayload,
  RecordPaymentPayload,
  RememberedProduct,
  WorkspaceData,
};

export const INITIAL_COMPANY_SETTINGS: CompanySettings =
  DEFAULT_COMPANY_SETTINGS;

interface AppStoreContextValue {
  userFullName: string;
  companyId: string;
  clients: ClientRecord[];
  invoices: InvoiceRecord[];
  savedProducts: RememberedProduct[];
  company: CompanySettings;
  credits: number;
  subscriptionUntil: string | null;
  hydrated: boolean;
  notify: (message: string, variant?: ToastVariant) => void;
  updateCompanySettings: (
    next: CompanySettings
  ) => Promise<{ ok: true; company: CompanySettings } | { ok: false; error: string }>;
  addInvoice: (
    payload: InvoiceFormPayload
  ) => Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }>;
  updateInvoice: (
    id: string,
    payload: InvoiceFormPayload
  ) => Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }>;
  updateInvoiceStatus: (
    id: string,
    status: InvoiceDisplayStatus
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  duplicateInvoice: (
    id: string
  ) => Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }>;
  cancelInvoice: (
    id: string,
    reason?: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  recordPayment: (
    invoiceId: string,
    payload: RecordPaymentPayload
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  deletePayment: (
    invoiceId: string,
    paymentId: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteInvoice: (
    id: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  getInvoiceById: (id: string) => InvoiceRecord | undefined;
  findDuplicateClient: (
    name: string,
    email: string,
    excludeId?: string
  ) => ClientRecord | undefined;
  addClient: (
    payload: ClientFormPayload
  ) => Promise<
    | { ok: true; client: ClientRecord }
    | { ok: false; error: string; existing?: ClientRecord }
  >;
  updateClient: (
    id: string,
    payload: ClientFormPayload
  ) => Promise<{ ok: true; client: ClientRecord } | { ok: false; error: string }>;
  deleteClient: (
    id: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  addProduct: (
    payload: ProductFormPayload
  ) => Promise<
    { ok: true; product: RememberedProduct } | { ok: false; error: string }
  >;
  updateProduct: (
    id: string,
    payload: ProductFormPayload
  ) => Promise<
    { ok: true; product: RememberedProduct } | { ok: false; error: string }
  >;
  rememberProduct: (description: string, unitPrice?: number) => Promise<void>;
  removeRememberedProduct: (
    productId: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

interface AppStoreProviderProps {
  children: ReactNode;
  userFullName: string;
  initialData?: WorkspaceData | null;
}

export function AppStoreProvider({
  children,
  userFullName,
  initialData,
}: AppStoreProviderProps) {
  const { toast } = useToast();

  const [companyId, setCompanyId] = useState<string>(
    initialData?.companyId ?? ""
  );
  const [company, setCompany] = useState<CompanySettings>(
    initialData?.company ?? DEFAULT_COMPANY_SETTINGS
  );
  const [clients, setClients] = useState<ClientRecord[]>(
    initialData?.clients ?? []
  );
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(
    initialData?.invoices ?? []
  );
  const [savedProducts, setSavedProducts] = useState<RememberedProduct[]>(
    initialData?.savedProducts ?? []
  );
  const [credits, setCredits] = useState<number>(initialData?.credits ?? 0);
  const [subscriptionUntil, setSubscriptionUntil] = useState<string | null>(
    initialData?.subscriptionUntil ?? null
  );
  const [prevInitialData, setPrevInitialData] = useState(initialData);

  // Synchronise le store client quand les données serveur sont rafraîchies
  if (initialData && initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    setCompanyId(initialData.companyId);
    setCompany(initialData.company);
    setClients(initialData.clients);
    setInvoices(initialData.invoices);
    setSavedProducts(initialData.savedProducts);
    setCredits(initialData.credits);
    setSubscriptionUntil(initialData.subscriptionUntil);
  }

  const notify = useCallback(
    (message: string, variant: ToastVariant = "success") => {
      toast({ title: message, variant });
    },
    [toast]
  );

  const findDuplicateClient = useCallback(
    (name: string, email: string, excludeId?: string) => {
      const normName = normalizeText(name);
      const normEmail = normalizeText(email);
      return clients.find((cli) => {
        if (excludeId && cli.id === excludeId) return false;
        if (normName && normalizeText(cli.name) === normName) return true;
        if (normEmail && cli.email && normalizeText(cli.email) === normEmail) {
          return true;
        }
        return false;
      });
    },
    [clients]
  );

  const getInvoiceById = useCallback(
    (id: string) => invoices.find((inv) => inv.id === id),
    [invoices]
  );

  const updateCompanySettings = useCallback(
    async (next: CompanySettings) => {
      const res = await saveCompanySettingsAction(next);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setCompany(res.company);
      notify("Paramètres de l'entreprise enregistrés dans Supabase.");
      return res;
    },
    [notify]
  );

  const addClient = useCallback(
    async (payload: ClientFormPayload) => {
      const res = await createClientAction(payload);
      if (!res.ok) {
        return res;
      }
      setClients((prev) => [res.client, ...prev]);
      notify(`Client « ${res.client.name} » ajouté et sauvegardé.`);
      return res;
    },
    [notify]
  );

  const updateClient = useCallback(
    async (id: string, payload: ClientFormPayload) => {
      const res = await updateClientAction(id, payload);
      if (!res.ok) {
        return res;
      }
      setClients((prev) =>
        prev.map((cli) => (cli.id === id ? res.client : cli))
      );
      notify(`Client « ${res.client.name} » mis à jour.`);
      return res;
    },
    [notify]
  );

  const deleteClient = useCallback(
    async (id: string) => {
      const res = await deleteClientAction(id);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setClients((prev) => prev.filter((cli) => cli.id !== id));
      notify("Client supprimé.");
      return res;
    },
    [notify]
  );

  const addProduct = useCallback(
    async (payload: ProductFormPayload) => {
      const res = await createProductAction(payload);
      if (!res.ok) {
        return res;
      }
      setSavedProducts((prev) => [res.product, ...prev]);
      notify(`Produit « ${res.product.description} » ajouté au catalogue.`);
      return res;
    },
    [notify]
  );

  const updateProduct = useCallback(
    async (id: string, payload: ProductFormPayload) => {
      const res = await updateProductAction(id, payload);
      if (!res.ok) {
        return res;
      }
      setSavedProducts((prev) =>
        prev.map((p) => (p.id === id ? res.product : p))
      );
      notify(`Produit « ${res.product.description} » mis à jour.`);
      return res;
    },
    [notify]
  );

  const rememberProduct = useCallback(
    async (description: string, unitPrice = 0) => {
      const cleanDesc = description.trim();
      if (cleanDesc.length < 2) return;
      const res = await rememberProductsAction([
        { description: cleanDesc, unitPrice },
      ]);
      if (res.ok && res.products.length > 0) {
        setSavedProducts(res.products);
      }
    },
    []
  );

  const removeRememberedProduct = useCallback(
    async (productId: string) => {
      const res = await deleteProductAction(productId);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setSavedProducts((prev) => prev.filter((p) => p.id !== productId));
      notify("Produit supprimé du catalogue.");
      return res;
    },
    [notify]
  );

  const mergeUpsertedProducts = useCallback(
    (upserted?: RememberedProduct[]) => {
      if (!upserted || upserted.length === 0) return;
      setSavedProducts((prev) => {
        const next = [...prev];
        for (const product of upserted) {
          const idx = next.findIndex((p) => p.id === product.id);
          if (idx >= 0) {
            next[idx] = product;
          } else {
            next.unshift(product);
          }
        }
        return next;
      });
    },
    []
  );

  const addInvoice = useCallback(
    async (payload: InvoiceFormPayload) => {
      const res = await createInvoiceAction(payload);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) => [res.invoice, ...prev]);
      mergeUpsertedProducts(res.products);

      const depositAmount = payload.initialDeposit?.amount ?? 0;
      notify(
        res.invoice.status === "draft"
          ? `Brouillon ${res.invoice.number} sauvegardé.`
          : depositAmount > 0
            ? `Facture ${res.invoice.number} enregistrée avec acompte de ${formatMoney(depositAmount, company.currency)}.`
            : `Facture ${res.invoice.number} enregistrée avec succès.`
      );
      return { ok: true as const, invoice: res.invoice };
    },
    [company.currency, mergeUpsertedProducts, notify]
  );

  const updateInvoice = useCallback(
    async (id: string, payload: InvoiceFormPayload) => {
      const res = await updateInvoiceAction(id, payload);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === id ? res.invoice : inv))
      );
      mergeUpsertedProducts(res.products);
      notify("Facture mise à jour.");
      return { ok: true as const, invoice: res.invoice };
    },
    [mergeUpsertedProducts, notify]
  );

  const updateInvoiceStatus = useCallback(
    async (id: string, status: InvoiceDisplayStatus) => {
      const res = await updateInvoiceStatusAction(id, status);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === id ? res.invoice : inv))
      );
      notify(`Statut changé en « ${STATUS_CONFIG[res.invoice.status].label} ».`);
      return { ok: true as const };
    },
    [notify]
  );

  const duplicateInvoice = useCallback(
    async (id: string) => {
      const res = await duplicateInvoiceAction(id);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) => [res.invoice, ...prev]);
      notify(
        `Facture dupliquée en brouillon (${res.invoice.number}).`,
        "info"
      );
      return res;
    },
    [notify]
  );

  const cancelInvoice = useCallback(
    async (id: string, reason?: string) => {
      const res = await cancelInvoiceAction(id, reason);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === id ? res.invoice : inv))
      );
      notify(`Facture ${res.invoice.number} annulée.`, "info");
      return { ok: true as const };
    },
    [notify]
  );

  const deleteInvoice = useCallback(
    async (id: string) => {
      const res = await deleteInvoiceAction(id);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) => prev.filter((inv) => inv.id !== id));
      notify("Facture supprimée.");
      return res;
    },
    [notify]
  );

  const recordPayment = useCallback(
    async (invoiceId: string, payload: RecordPaymentPayload) => {
      const res = await recordPaymentAction(invoiceId, payload);
      if (!res.ok) {
        return res;
      }
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? res.invoice : inv))
      );
      notify(
        res.invoice.remainingAmount === 0
          ? `Facture soldée ! Statut passé en « ${STATUS_CONFIG[res.invoice.status].label} ».`
          : `Acompte de ${formatMoney(Math.round(payload.amount), company.currency)} enregistré — reste ${formatMoney(res.invoice.remainingAmount, company.currency)}.`
      );
      return { ok: true as const };
    },
    [company.currency, notify]
  );

  const deletePayment = useCallback(
    async (invoiceId: string, paymentId: string) => {
      const res = await deletePaymentAction(invoiceId, paymentId);
      if (!res.ok) {
        notify(res.error, "error");
        return res;
      }
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? res.invoice : inv))
      );
      notify("Paiement supprimé et solde recalculé.");
      return { ok: true as const };
    },
    [notify]
  );

  const value = useMemo<AppStoreContextValue>(
    () => ({
      userFullName,
      companyId,
      clients,
      invoices,
      savedProducts,
      company,
      credits,
      subscriptionUntil,
      hydrated: true,
      notify,
      updateCompanySettings,
      addInvoice,
      updateInvoice,
      updateInvoiceStatus,
      duplicateInvoice,
      cancelInvoice,
      recordPayment,
      deletePayment,
      deleteInvoice,
      getInvoiceById,
      findDuplicateClient,
      addClient,
      updateClient,
      deleteClient,
      addProduct,
      updateProduct,
      rememberProduct,
      removeRememberedProduct,
    }),
    [
      userFullName,
      companyId,
      clients,
      invoices,
      savedProducts,
      company,
      credits,
      subscriptionUntil,
      notify,
      updateCompanySettings,
      addInvoice,
      updateInvoice,
      updateInvoiceStatus,
      duplicateInvoice,
      cancelInvoice,
      recordPayment,
      deletePayment,
      deleteInvoice,
      getInvoiceById,
      findDuplicateClient,
      addClient,
      updateClient,
      deleteClient,
      addProduct,
      updateProduct,
      rememberProduct,
      removeRememberedProduct,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error("useAppStore doit être utilisé dans AppStoreProvider.");
  }
  return ctx;
}

// Alias de compatibilité pour les composants existants
export const MockStoreProvider = AppStoreProvider;
export const useMockStore = useAppStore;
