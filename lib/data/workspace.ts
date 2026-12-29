import type { DiscountType, InvoiceLineInput } from "@/lib/invoice-math";
import type {
  InvoiceDisplayStatus,
  InvoicePayment,
  PaymentMethod,
} from "@/lib/mock-dashboard-data";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_COMPANY_SETTINGS,
  type ClientRecord,
  type ClientType,
  type CompanySettings,
  type InvoiceRecord,
  type RememberedProduct,
  type WorkspaceData,
} from "@/lib/types";

type CompanyRow = Tables<"companies">;
type ClientRow = Tables<"clients">;
type ProductRow = Tables<"products">;
type InvoiceRow = Tables<"invoices">;
type InvoiceItemRow = Tables<"invoice_items">;
type PaymentRow = Tables<"payments">;

export interface ActiveCompanyContext {
  userId: string;
  companyId: string;
  companyRow: CompanyRow;
}

function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function resolveLogoUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  logoPath: string | null
): string | null {
  if (!logoPath) return null;
  if (logoPath.startsWith("http://") || logoPath.startsWith("https://")) {
    return logoPath;
  }
  const { data } = supabase.storage.from("logos").getPublicUrl(logoPath);
  return data.publicUrl ?? null;
}

export function mapCompanyRow(
  row: CompanyRow,
  logoUrl: string | null
): CompanySettings {
  return {
    name: row.name,
    legalForm: row.legal_form,
    email: row.email,
    phone: row.phone,
    address: row.address,
    city: row.city,
    country: row.country,
    currency: row.currency,
    taxIdLabel: row.tax_id_label,
    taxId: row.tax_id,
    rccm: row.rccm,
    logoDataUrl: logoUrl,
    invoicePrefix: row.invoice_prefix,
    defaultTaxRate: Number(row.default_tax_rate),
    defaultPaymentTermsDays: row.default_payment_terms_days,
    waveNumber: row.wave_number,
    orangeMoneyNumber: row.orange_money_number,
    freeMoneyNumber: row.free_money_number,
    bankDetails: row.bank_details,
    defaultNotes: row.default_notes,
  };
}

export function mapClientRow(row: ClientRow): ClientRecord {
  return {
    id: row.id,
    type: (row.type === "company" ? "company" : "individual") as ClientType,
    name: row.name,
    contactName: row.contact_name || undefined,
    email: row.email,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at.slice(0, 10),
  };
}

export function mapProductRow(row: ProductRow): RememberedProduct {
  return {
    id: row.id,
    description: row.description,
    lastUnitPrice: Number(row.unit_price),
    unit: row.unit || "Unité",
    usageCount: row.usage_count,
    lastUsedAt: new Date(row.last_used_at).getTime(),
  };
}

export function deriveDisplayStatus(row: {
  status: string;
  is_delivered: boolean;
  total: number;
  amount_paid: number;
  due_date: string;
}): InvoiceDisplayStatus {
  if (row.status === "draft") return "draft";
  if (row.status === "cancelled") return "cancelled";

  const total = Number(row.total);
  const amountPaid = Number(row.amount_paid);

  if (row.status === "paid" || (total > 0 && amountPaid >= total)) {
    return row.is_delivered ? "paid_delivered" : "paid_not_delivered";
  }

  if (amountPaid > 0) {
    return row.is_delivered ? "partial_delivered" : "partial_not_delivered";
  }

  if (
    row.status === "overdue" ||
    (row.status === "sent" && !row.is_delivered && row.due_date < getTodayISO())
  ) {
    return "overdue";
  }

  if (row.is_delivered) {
    return "delivered_not_paid";
  }

  return "sent";
}

interface ClientSnapshot {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export function mapInvoiceRow(
  row: InvoiceRow,
  items: InvoiceItemRow[],
  payments: PaymentRow[],
  clientMap?: Map<string, ClientRow>
): InvoiceRecord {
  const snapshot = (
    row.client_snapshot && typeof row.client_snapshot === "object"
      ? row.client_snapshot
      : {}
  ) as ClientSnapshot;

  const liveClient = row.client_id ? clientMap?.get(row.client_id) : undefined;
  const total = Number(row.total);
  const amountPaid = Number(row.amount_paid);
  const status = deriveDisplayStatus(row);
  const remainingAmount =
    status === "cancelled" ||
    status === "paid_delivered" ||
    status === "paid_not_delivered"
      ? 0
      : Math.max(0, total - amountPaid);

  const mappedItems: InvoiceLineInput[] = [...items]
    .sort((a, b) => a.position - b.position)
    .map((item) => ({
      id: item.id,
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
    }));

  const mappedPayments: InvoicePayment[] = [...payments]
    .sort((a, b) => a.paid_on.localeCompare(b.paid_on))
    .map((p) => ({
      id: p.id,
      amount: Number(p.amount),
      method: p.method as PaymentMethod,
      paidOn: p.paid_on,
      note: p.note || undefined,
    }));

  const discountType = (
    row.discount_type === "percent" || row.discount_type === "fixed"
      ? row.discount_type
      : "none"
  ) as DiscountType;

  return {
    id: row.id,
    number: row.number,
    clientId: row.client_id ?? "",
    clientName: snapshot.name || liveClient?.name || "Client supprimé",
    clientEmail: snapshot.email ?? liveClient?.email ?? "",
    clientPhone: snapshot.phone ?? liveClient?.phone ?? "",
    clientAddress: snapshot.address ?? liveClient?.address ?? "",
    issueDate: row.issue_date,
    dueDate: row.due_date,
    items: mappedItems,
    taxRate: Number(row.tax_rate),
    discountType,
    discountValue: Number(row.discount_value),
    discountTotal: Number(row.discount_total),
    subtotal: Number(row.subtotal),
    taxAmount: Number(row.tax_amount),
    total,
    payments: mappedPayments,
    amountPaid,
    remainingAmount,
    status,
    notes: row.notes || undefined,
    cancelReason: row.cancel_reason || undefined,
  };
}

/**
 * Vérifie l'utilisateur connecté via `getUser()` et résout son entreprise active
 * en 1 seule requête jointe (`company_members` + `companies`).
 */
export async function getActiveCompanyContext(): Promise<ActiveCompanyContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: membership, error: memberError } = await supabase
    .from("company_members")
    .select("company_id, companies(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memberError || !membership) {
    return null;
  }

  const rawCompany = membership.companies;
  const companyRow = Array.isArray(rawCompany) ? rawCompany[0] : rawCompany;
  if (!companyRow) {
    return null;
  }

  return {
    userId: user.id,
    companyId: companyRow.id,
    companyRow,
  };
}

/**
 * Résout rapidement uniquement `userId` et `companyId` (évite de transférer toute la ligne `companies`).
 */
export async function getActiveCompanyId(): Promise<{
  userId: string;
  companyId: string;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: membership, error: memberError } = await supabase
    .from("company_members")
    .select("company_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memberError || !membership) {
    return null;
  }

  return {
    userId: user.id,
    companyId: membership.company_id,
  };
}

/**
 * Charge l'ensemble des données de l'entreprise en parallèle (0 requête N+1).
 */
export async function loadWorkspaceData(): Promise<WorkspaceData | null> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) return null;

  const supabase = await createClient();
  const { companyId, companyRow } = ctx;

  const [
    clientsRes,
    productsRes,
    invoicesRes,
    itemsRes,
    paymentsRes,
    creditsRes,
  ] = await Promise.all([
      supabase
        .from("clients")
        .select("*")
        .eq("company_id", companyId)
        .is("archived_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("products")
        .select("*")
        .eq("company_id", companyId)
        .is("archived_at", null)
        .order("last_used_at", { ascending: false }),
      supabase
        .from("invoices")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      supabase
        .from("invoice_items")
        .select("*")
        .eq("company_id", companyId)
        .order("position", { ascending: true }),
      supabase
        .from("payments")
        .select("*")
        .eq("company_id", companyId)
        .order("paid_on", { ascending: true }),
      supabase
        .from("company_credits")
        .select("balance, subscription_until")
        .eq("company_id", companyId)
        .maybeSingle(),
    ]);

  if (creditsRes.error) {
    console.error("[credits] lecture du solde:", creditsRes.error.message);
  }

  const subscriptionUntil = creditsRes.data?.subscription_until ?? null;

  const clientRows = clientsRes.data ?? [];
  const productRows = productsRes.data ?? [];
  const invoiceRows = invoicesRes.data ?? [];
  const itemRows = itemsRes.data ?? [];
  const paymentRows = paymentsRes.data ?? [];

  const clientMap = new Map<string, ClientRow>();
  for (const c of clientRows) {
    clientMap.set(c.id, c);
  }

  const itemsByInvoice = new Map<string, InvoiceItemRow[]>();
  for (const item of itemRows) {
    const list = itemsByInvoice.get(item.invoice_id);
    if (list) list.push(item);
    else itemsByInvoice.set(item.invoice_id, [item]);
  }

  const paymentsByInvoice = new Map<string, PaymentRow[]>();
  for (const pay of paymentRows) {
    const list = paymentsByInvoice.get(pay.invoice_id);
    if (list) list.push(pay);
    else paymentsByInvoice.set(pay.invoice_id, [pay]);
  }

  const logoUrl = resolveLogoUrl(supabase, companyRow.logo_path);

  return {
    companyId,
    company: mapCompanyRow(companyRow, logoUrl) ?? DEFAULT_COMPANY_SETTINGS,
    clients: clientRows.map(mapClientRow),
    savedProducts: productRows.map(mapProductRow),
    credits: creditsRes.data?.balance ?? 0,
    subscriptionUntil:
      subscriptionUntil && Date.parse(subscriptionUntil) > Date.now()
        ? subscriptionUntil
        : null,
    invoices: invoiceRows.map((inv) =>
      mapInvoiceRow(
        inv,
        itemsByInvoice.get(inv.id) ?? [],
        paymentsByInvoice.get(inv.id) ?? [],
        clientMap
      )
    ),
  };
}

/**
 * Recharge une facture unique avec ses lignes et paiements après mutation.
 */
export async function loadInvoiceById(
  companyId: string,
  invoiceId: string
): Promise<InvoiceRecord | null> {
  const supabase = await createClient();

  const [invRes, itemsRes, paymentsRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("company_id", companyId)
      .eq("id", invoiceId)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("company_id", companyId)
      .eq("invoice_id", invoiceId)
      .order("position", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .eq("company_id", companyId)
      .eq("invoice_id", invoiceId)
      .order("paid_on", { ascending: true }),
  ]);

  if (invRes.error || !invRes.data) {
    return null;
  }

  return mapInvoiceRow(
    invRes.data,
    itemsRes.data ?? [],
    paymentsRes.data ?? []
  );
}
