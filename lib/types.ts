import type { DiscountType, InvoiceLineInput } from "@/lib/invoice-math";
import type {
  InvoiceDisplayStatus,
  InvoicePayment,
  PaymentMethod,
} from "@/lib/mock-dashboard-data";

export type ClientType = "individual" | "company";

export interface ClientRecord {
  id: string;
  type?: ClientType;
  name: string;
  contactName?: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
}

export interface RememberedProduct {
  id: string;
  description: string;
  lastUnitPrice: number;
  unit?: string;
  usageCount: number;
  lastUsedAt: number;
}

export interface ProductFormPayload {
  description: string;
  lastUnitPrice: number;
  unit?: string;
}

export interface CompanySettings {
  name: string;
  legalForm: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  currency: string;
  taxIdLabel: string;
  taxId: string;
  rccm: string;
  logoDataUrl: string | null;
  invoicePrefix: string;
  defaultTaxRate: number;
  defaultPaymentTermsDays: number;
  waveNumber: string;
  orangeMoneyNumber: string;
  freeMoneyNumber: string;
  bankDetails: string;
  defaultNotes: string;
}

export interface InvoiceRecord {
  id: string;
  number: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  items: InvoiceLineInput[];
  taxRate: number;
  discountType?: DiscountType;
  discountValue?: number;
  discountTotal?: number;
  subtotal: number;
  taxAmount: number;
  total: number;
  payments: InvoicePayment[];
  amountPaid: number;
  remainingAmount: number;
  status: InvoiceDisplayStatus;
  notes?: string;
  cancelReason?: string;
}

export interface InvoiceFormPayload {
  clientId: string;
  issueDate: string;
  dueDate: string;
  items: InvoiceLineInput[];
  taxRate: number;
  discountType?: DiscountType;
  discountValue?: number;
  status: InvoiceDisplayStatus;
  notes?: string;
  initialDeposit?: {
    amount: number;
    method: PaymentMethod;
    delivered: boolean;
  };
}

export interface RecordPaymentPayload {
  amount: number;
  method: PaymentMethod;
  paidOn: string;
  note?: string;
  delivered: boolean;
}

export interface ClientFormPayload {
  type?: ClientType;
  name: string;
  contactName?: string;
  email: string;
  phone: string;
  address: string;
}

export interface WorkspaceData {
  companyId: string;
  company: CompanySettings;
  clients: ClientRecord[];
  invoices: InvoiceRecord[];
  savedProducts: RememberedProduct[];
  /** Solde de crédits ; débité par Postgres à l'émission d'une facture. */
  credits: number;
  /** Fin de l'abonnement en cours (ISO), null sans abonnement actif. */
  subscriptionUntil: string | null;
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  name: "Mon Entreprise",
  legalForm: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "Sénégal",
  currency: "XOF",
  taxIdLabel: "NINEA",
  taxId: "",
  rccm: "",
  logoDataUrl: null,
  invoicePrefix: "FAC",
  defaultTaxRate: 18,
  defaultPaymentTermsDays: 15,
  waveNumber: "",
  orangeMoneyNumber: "",
  freeMoneyNumber: "",
  bankDetails: "",
  defaultNotes:
    "Paiement accepté via Wave, Orange Money ou virement bancaire.",
};

export function normalizeText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
