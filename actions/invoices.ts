"use server";

import { revalidatePath } from "next/cache";
import {
  INSUFFICIENT_CREDITS_MESSAGE,
  isInsufficientCreditsError,
} from "@/lib/credits";
import {
  getActiveCompanyContext,
  getActiveCompanyId,
  loadInvoiceById,
  mapInvoiceRow,
  mapProductRow,
} from "@/lib/data/workspace";
import { removeInvoicePdf } from "@/lib/data/invoice-pdfs";
import { computeInvoiceTotals, computeLineTotal } from "@/lib/invoice-math";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeText,
  type InvoiceFormPayload,
  type InvoiceRecord,
  type RememberedProduct,
} from "@/lib/types";
import { invoiceSchema } from "@/lib/validation/schemas";

interface FastInvoiceRpcPayload {
  invoice: Tables<"invoices">;
  items: Tables<"invoice_items">[];
  payments: Tables<"payments">[];
  products?: Tables<"products">[];
}

function displayStatusToDbFields(status: InvoiceDisplayStatus): {
  dbStatus: "draft" | "sent" | "paid" | "overdue" | "cancelled";
  isDelivered: boolean;
} {
  switch (status) {
    case "draft":
      return { dbStatus: "draft", isDelivered: false };
    case "cancelled":
      return { dbStatus: "cancelled", isDelivered: false };
    case "paid_delivered":
      return { dbStatus: "paid", isDelivered: true };
    case "paid_not_delivered":
      return { dbStatus: "paid", isDelivered: false };
    case "partial_delivered":
      return { dbStatus: "sent", isDelivered: true };
    case "partial_not_delivered":
      return { dbStatus: "sent", isDelivered: false };
    case "delivered_not_paid":
      return { dbStatus: "sent", isDelivered: true };
    case "overdue":
      return { dbStatus: "overdue", isDelivered: false };
    case "sent":
    default:
      return { dbStatus: "sent", isDelivered: false };
  }
}

function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysISO(baseISO: string, days: number): string {
  const d = new Date(`${baseISO}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function createInvoiceAction(
  payload: InvoiceFormPayload
): Promise<
  | { ok: true; invoice: InvoiceRecord; products?: RememberedProduct[] }
  | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyId();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = invoiceSchema.safeParse({
    clientId: payload.clientId,
    issueDate: payload.issueDate,
    dueDate: payload.dueDate,
    taxRate: Number(payload.taxRate) || 0,
    discountType: payload.discountType ?? "none",
    discountValue: Number(payload.discountValue) || 0,
    items: payload.items.map((item) => ({
      id: item.id || "line",
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Math.max(0, Math.round(Number(item.unitPrice) || 0)),
    })),
    notes: payload.notes ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Veuillez vérifier les champs de la facture.",
    };
  }

  // Recalcul strict côté serveur (on ne fait jamais confiance aux totaux navigateur)
  const totals = computeInvoiceTotals(parsed.data.items, parsed.data.taxRate, {
    type: parsed.data.discountType,
    value: parsed.data.discountValue,
  });

  const depositAmount =
    payload.status !== "draft" &&
    payload.initialDeposit &&
    payload.initialDeposit.amount > 0
      ? Math.min(Math.round(payload.initialDeposit.amount), totals.total)
      : 0;

  const mapped = displayStatusToDbFields(payload.status);
  const isDelivered =
    depositAmount > 0 && payload.initialDeposit
      ? payload.initialDeposit.delivered
      : mapped.isDelivered;

  const itemsJson: Json = parsed.data.items.map((line) => ({
    description: line.description,
    normalizedDescription: normalizeText(line.description),
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    lineTotal: computeLineTotal(line.quantity, line.unitPrice),
  }));

  const supabase = await createClient();
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "create_invoice_with_items",
    {
      p_company_id: ctx.companyId,
      p_client_id: parsed.data.clientId,
      p_status: mapped.dbStatus,
      p_is_delivered: isDelivered,
      p_issue_date: parsed.data.issueDate,
      p_due_date: parsed.data.dueDate,
      p_tax_rate: totals.taxRate,
      p_discount_type: totals.discountType,
      p_discount_value: totals.discountValue,
      p_subtotal: totals.subtotal,
      p_discount_total: totals.discountTotal,
      p_tax_amount: totals.taxAmount,
      p_total: totals.total,
      p_notes: parsed.data.notes || null,
      p_items: itemsJson,
      p_deposit_amount: depositAmount,
      p_deposit_method:
        depositAmount > 0 && payload.initialDeposit
          ? payload.initialDeposit.method
          : null,
      p_deposit_note:
        depositAmount > 0 && payload.initialDeposit
          ? payload.initialDeposit.delivered
            ? "Acompte reçu à la livraison"
            : "Acompte reçu à la commande"
          : null,
    }
  );

  if (rpcError || !rpcData) {
    if (isInsufficientCreditsError(rpcError)) {
      return { ok: false, error: INSUFFICIENT_CREDITS_MESSAGE };
    }
    console.error("[invoices] create_invoice_with_items error:", rpcError?.message);
    return {
      ok: false,
      error: "Impossible d'enregistrer la facture en base de données.",
    };
  }

  const bundle = rpcData as unknown as FastInvoiceRpcPayload;
  const hydrated = mapInvoiceRow(
    bundle.invoice,
    bundle.items ?? [],
    bundle.payments ?? []
  );

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath("/products");
  revalidatePath(`/clients/${parsed.data.clientId}`);

  return {
    ok: true,
    invoice: hydrated,
    products: (bundle.products ?? []).map(mapProductRow),
  };
}

export async function updateInvoiceAction(
  id: string,
  payload: InvoiceFormPayload
): Promise<
  | { ok: true; invoice: InvoiceRecord; products?: RememberedProduct[] }
  | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyId();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = invoiceSchema.safeParse({
    clientId: payload.clientId,
    issueDate: payload.issueDate,
    dueDate: payload.dueDate,
    taxRate: Number(payload.taxRate) || 0,
    discountType: payload.discountType ?? "none",
    discountValue: Number(payload.discountValue) || 0,
    items: payload.items.map((item) => ({
      id: item.id || "line",
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Math.max(0, Math.round(Number(item.unitPrice) || 0)),
    })),
    notes: payload.notes ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Veuillez vérifier les champs de la facture.",
    };
  }

  const totals = computeInvoiceTotals(parsed.data.items, parsed.data.taxRate, {
    type: parsed.data.discountType,
    value: parsed.data.discountValue,
  });

  const mapped = displayStatusToDbFields(payload.status);
  const itemsJson: Json = parsed.data.items.map((line) => ({
    description: line.description,
    normalizedDescription: normalizeText(line.description),
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    lineTotal: computeLineTotal(line.quantity, line.unitPrice),
  }));

  const supabase = await createClient();
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "update_invoice_with_items",
    {
      p_company_id: ctx.companyId,
      p_invoice_id: id,
      p_client_id: parsed.data.clientId,
      p_status: mapped.dbStatus,
      p_is_delivered: mapped.isDelivered,
      p_issue_date: parsed.data.issueDate,
      p_due_date: parsed.data.dueDate,
      p_tax_rate: totals.taxRate,
      p_discount_type: totals.discountType,
      p_discount_value: totals.discountValue,
      p_subtotal: totals.subtotal,
      p_discount_total: totals.discountTotal,
      p_tax_amount: totals.taxAmount,
      p_total: totals.total,
      p_notes: parsed.data.notes || null,
      p_items: itemsJson,
    }
  );

  if (rpcError || !rpcData) {
    if (isInsufficientCreditsError(rpcError)) {
      return { ok: false, error: INSUFFICIENT_CREDITS_MESSAGE };
    }
    console.error("[invoices] update_invoice_with_items error:", rpcError?.message);
    return { ok: false, error: "Impossible de mettre à jour cette facture." };
  }

  const bundle = rpcData as unknown as FastInvoiceRpcPayload;
  const hydrated = mapInvoiceRow(
    bundle.invoice,
    bundle.items ?? [],
    bundle.payments ?? []
  );

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath("/products");
  revalidatePath(`/invoices/${id}`);

  return {
    ok: true,
    invoice: hydrated,
    products: (bundle.products ?? []).map(mapProductRow),
  };
}

export async function updateInvoiceStatusAction(
  id: string,
  status: InvoiceDisplayStatus
): Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();
  const { data: target, error: fetchError } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", id)
    .eq("company_id", ctx.companyId)
    .single();

  if (fetchError || !target) {
    return { ok: false, error: "Facture introuvable." };
  }

  const currentPaid = Number(target.amount_paid);
  const total = Number(target.total);

  if (status === "cancelled" && currentPaid > 0) {
    return {
      ok: false,
      error:
        "Impossible d'annuler une facture qui comporte déjà un paiement.",
    };
  }

  const mapped = displayStatusToDbFields(status);
  const nowIso = new Date().toISOString();

  if (status === "paid_delivered" || status === "paid_not_delivered") {
    const missing = Math.max(0, total - currentPaid);
    if (missing > 0) {
      // Solder un brouillon l'émet, donc débite des crédits (triggers Postgres)
      const { error: payError } = await supabase.from("payments").insert({
        company_id: ctx.companyId,
        invoice_id: id,
        amount: missing,
        method: "Espèces",
        paid_on: getTodayISO(),
        note: "Soldée par changement de statut",
        created_by: ctx.userId,
      });
      if (payError) {
        return {
          ok: false,
          error: isInsufficientCreditsError(payError)
            ? INSUFFICIENT_CREDITS_MESSAGE
            : "Impossible de solder cette facture.",
        };
      }
    }
  } else if (
    (status === "draft" ||
      status === "sent" ||
      status === "delivered_not_paid" ||
      status === "overdue") &&
    currentPaid >= total &&
    total > 0
  ) {
    await supabase
      .from("payments")
      .delete()
      .eq("invoice_id", id)
      .eq("company_id", ctx.companyId);
  }

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      status: mapped.dbStatus,
      is_delivered: mapped.isDelivered,
      delivered_at: mapped.isDelivered
        ? target.delivered_at ?? nowIso
        : null,
      cancelled_at: status === "cancelled" ? nowIso : null,
      sent_at:
        mapped.dbStatus !== "draft" ? target.sent_at ?? nowIso : null,
    })
    .eq("id", id)
    .eq("company_id", ctx.companyId);

  if (updateError) {
    if (isInsufficientCreditsError(updateError)) {
      return { ok: false, error: INSUFFICIENT_CREDITS_MESSAGE };
    }
    return { ok: false, error: "Impossible de modifier le statut." };
  }

  const hydrated = await loadInvoiceById(ctx.companyId, id);
  if (!hydrated) {
    return { ok: false, error: "Facture introuvable." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);

  return { ok: true, invoice: hydrated };
}

export async function duplicateInvoiceAction(
  id: string
): Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();
  const [sourceRes, itemsRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .eq("company_id", ctx.companyId)
      .single(),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", id)
      .eq("company_id", ctx.companyId)
      .order("position", { ascending: true }),
  ]);

  if (sourceRes.error || !sourceRes.data) {
    return { ok: false, error: "Facture source introuvable." };
  }

  const today = getTodayISO();
  const dueDate = addDaysISO(
    today,
    ctx.companyRow.default_payment_terms_days ?? 15
  );
  const year = Number(today.slice(0, 4));

  const { data: nextNumber, error: seqError } = await supabase.rpc(
    "next_invoice_number",
    {
      p_company_id: ctx.companyId,
      p_year: year,
    }
  );

  if (seqError || !nextNumber) {
    return { ok: false, error: "Impossible d'attribuer un nouveau numéro." };
  }

  const src = sourceRes.data;
  const { data: created, error: insertError } = await supabase
    .from("invoices")
    .insert({
      company_id: ctx.companyId,
      client_id: src.client_id,
      number: nextNumber,
      status: "draft",
      is_delivered: false,
      issue_date: today,
      due_date: dueDate,
      currency: src.currency,
      tax_rate: src.tax_rate,
      discount_type: src.discount_type,
      discount_value: src.discount_value,
      subtotal: src.subtotal,
      discount_total: src.discount_total,
      tax_amount: src.tax_amount,
      total: src.total,
      amount_paid: 0,
      notes: src.notes,
      client_snapshot: src.client_snapshot,
      company_snapshot: src.company_snapshot,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (insertError || !created) {
    return { ok: false, error: "Impossible de dupliquer cette facture." };
  }

  const srcItems = itemsRes.data ?? [];
  if (srcItems.length > 0) {
    await supabase.from("invoice_items").insert(
      srcItems.map((item, idx) => ({
        company_id: ctx.companyId,
        invoice_id: created.id,
        position: idx,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        line_total: item.line_total,
      }))
    );
  }

  const hydrated = await loadInvoiceById(ctx.companyId, created.id);
  if (!hydrated) {
    return { ok: false, error: "Facture dupliquée mais introuvable." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");

  return { ok: true, invoice: hydrated };
}

export async function cancelInvoiceAction(
  id: string,
  reason?: string
): Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();
  const { data: target, error: fetchError } = await supabase
    .from("invoices")
    .select("amount_paid, number")
    .eq("id", id)
    .eq("company_id", ctx.companyId)
    .single();

  if (fetchError || !target) {
    return { ok: false, error: "Facture introuvable." };
  }

  if (Number(target.amount_paid) > 0) {
    return {
      ok: false,
      error:
        "Impossible d'annuler une facture avec un paiement enregistré. Supprimez d'abord les paiements.",
    };
  }

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancel_reason: reason?.trim() || null,
    })
    .eq("id", id)
    .eq("company_id", ctx.companyId);

  if (updateError) {
    return { ok: false, error: "Impossible d'annuler cette facture." };
  }

  await supabase.from("activity_log").insert({
    company_id: ctx.companyId,
    invoice_id: id,
    actor_id: ctx.userId,
    action: "invoice_cancelled",
    metadata: { reason: reason?.trim() || null },
  });

  const hydrated = await loadInvoiceById(ctx.companyId, id);
  if (!hydrated) {
    return { ok: false, error: "Facture introuvable." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);

  return { ok: true, invoice: hydrated };
}

export async function deleteInvoiceAction(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("invoices")
    .delete()
    .eq("id", id)
    .eq("company_id", ctx.companyId)
    .select("id");

  if (error) {
    return { ok: false, error: "Impossible de supprimer cette facture." };
  }
  // Le lien envoyé au client cesse aussi de fonctionner.
  if (deleted.length > 0) await removeInvoicePdf(id);

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  return { ok: true };
}
