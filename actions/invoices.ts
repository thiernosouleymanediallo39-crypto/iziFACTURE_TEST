"use server";

import { revalidatePath } from "next/cache";
import { rememberProductsAction } from "@/actions/products";
import {
  getActiveCompanyContext,
  loadInvoiceById,
} from "@/lib/data/workspace";
import { computeInvoiceTotals, computeLineTotal } from "@/lib/invoice-math";
import type { InvoiceDisplayStatus } from "@/lib/mock-dashboard-data";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type {
  InvoiceFormPayload,
  InvoiceRecord,
  RememberedProduct,
} from "@/lib/types";
import { invoiceSchema } from "@/lib/validation/schemas";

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
  const ctx = await getActiveCompanyContext();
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

  const supabase = await createClient();

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("*")
    .eq("id", parsed.data.clientId)
    .eq("company_id", ctx.companyId)
    .single();

  if (clientError || !client) {
    return { ok: false, error: "Client introuvable." };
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

  const year = Number(parsed.data.issueDate.slice(0, 4)) || new Date().getFullYear();

  const { data: invoiceNumber, error: seqError } = await supabase.rpc(
    "next_invoice_number",
    {
      p_company_id: ctx.companyId,
      p_year: year,
    }
  );

  if (seqError || !invoiceNumber) {
    return {
      ok: false,
      error: "Impossible d'attribuer le numéro séquentiel de facture.",
    };
  }

  const mapped = displayStatusToDbFields(payload.status);
  const isDelivered =
    depositAmount > 0 && payload.initialDeposit
      ? payload.initialDeposit.delivered
      : mapped.isDelivered;

  const nowIso = new Date().toISOString();

  const clientSnapshot: Json = {
    name: client.name,
    email: client.email,
    phone: client.phone,
    address: client.address,
    contactName: client.contact_name,
    type: client.type,
  };

  const companySnapshot: Json = {
    name: ctx.companyRow.name,
    legalForm: ctx.companyRow.legal_form,
    email: ctx.companyRow.email,
    phone: ctx.companyRow.phone,
    address: ctx.companyRow.address,
    city: ctx.companyRow.city,
    country: ctx.companyRow.country,
    taxIdLabel: ctx.companyRow.tax_id_label,
    taxId: ctx.companyRow.tax_id,
    rccm: ctx.companyRow.rccm,
  };

  const { data: createdInvoice, error: insertError } = await supabase
    .from("invoices")
    .insert({
      company_id: ctx.companyId,
      client_id: client.id,
      number: invoiceNumber,
      status: mapped.dbStatus,
      is_delivered: isDelivered,
      delivered_at: isDelivered ? nowIso : null,
      issue_date: parsed.data.issueDate,
      due_date: parsed.data.dueDate,
      currency: ctx.companyRow.currency,
      tax_rate: totals.taxRate,
      discount_type: totals.discountType,
      discount_value: totals.discountValue,
      subtotal: totals.subtotal,
      discount_total: totals.discountTotal,
      tax_amount: totals.taxAmount,
      total: totals.total,
      amount_paid: 0,
      notes: parsed.data.notes || null,
      client_snapshot: clientSnapshot,
      company_snapshot: companySnapshot,
      sent_at: mapped.dbStatus !== "draft" ? nowIso : null,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (insertError || !createdInvoice) {
    return {
      ok: false,
      error: "Impossible d'enregistrer la facture en base de données.",
    };
  }

  // Batch insert des lignes de facture
  const itemRows = parsed.data.items.map((line, index) => ({
    company_id: ctx.companyId,
    invoice_id: createdInvoice.id,
    position: index,
    description: line.description,
    quantity: line.quantity,
    unit_price: line.unitPrice,
    line_total: computeLineTotal(line.quantity, line.unitPrice),
  }));

  const { error: itemsError } = await supabase
    .from("invoice_items")
    .insert(itemRows);

  if (itemsError) {
    await supabase
      .from("invoices")
      .delete()
      .eq("id", createdInvoice.id)
      .eq("company_id", ctx.companyId);
    return {
      ok: false,
      error: "Impossible d'enregistrer les lignes de la facture.",
    };
  }

  // Acompte initial éventuel (le trigger Postgres met à jour amount_paid & status)
  if (depositAmount > 0 && payload.initialDeposit) {
    await supabase.from("payments").insert({
      company_id: ctx.companyId,
      invoice_id: createdInvoice.id,
      amount: depositAmount,
      method: payload.initialDeposit.method,
      paid_on: parsed.data.issueDate,
      note: payload.initialDeposit.delivered
        ? "Acompte reçu à la livraison"
        : "Acompte reçu à la commande",
      created_by: ctx.userId,
    });
  }

  await supabase.from("activity_log").insert({
    company_id: ctx.companyId,
    invoice_id: createdInvoice.id,
    actor_id: ctx.userId,
    action: mapped.dbStatus === "draft" ? "invoice_draft_created" : "invoice_created",
    metadata: { number: invoiceNumber, total: totals.total },
  });

  const productsRes = await rememberProductsAction(
    parsed.data.items.map((l) => ({
      description: l.description,
      unitPrice: l.unitPrice,
    }))
  );

  const hydrated = await loadInvoiceById(ctx.companyId, createdInvoice.id);
  if (!hydrated) {
    return { ok: false, error: "Facture créée mais impossible de la recharger." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath(`/clients/${client.id}`);

  return {
    ok: true,
    invoice: hydrated,
    products: productsRes.ok ? productsRes.products : undefined,
  };
}

export async function updateInvoiceAction(
  id: string,
  payload: InvoiceFormPayload
): Promise<
  | { ok: true; invoice: InvoiceRecord; products?: RememberedProduct[] }
  | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyContext();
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

  const supabase = await createClient();

  const [existingRes, clientRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("id", id)
      .eq("company_id", ctx.companyId)
      .single(),
    supabase
      .from("clients")
      .select("*")
      .eq("id", parsed.data.clientId)
      .eq("company_id", ctx.companyId)
      .single(),
  ]);

  if (existingRes.error || !existingRes.data) {
    return { ok: false, error: "Facture introuvable." };
  }
  if (clientRes.error || !clientRes.data) {
    return { ok: false, error: "Client introuvable." };
  }

  const totals = computeInvoiceTotals(parsed.data.items, parsed.data.taxRate, {
    type: parsed.data.discountType,
    value: parsed.data.discountValue,
  });

  const mapped = displayStatusToDbFields(payload.status);
  const existingAmountPaid = Number(existingRes.data.amount_paid);
  const finalDbStatus =
    mapped.dbStatus !== "draft" &&
    mapped.dbStatus !== "cancelled" &&
    totals.total > 0 &&
    existingAmountPaid >= totals.total
      ? "paid"
      : mapped.dbStatus;

  const clientSnapshot: Json = {
    name: clientRes.data.name,
    email: clientRes.data.email,
    phone: clientRes.data.phone,
    address: clientRes.data.address,
    contactName: clientRes.data.contact_name,
    type: clientRes.data.type,
  };

  const { error: updateError } = await supabase
    .from("invoices")
    .update({
      client_id: clientRes.data.id,
      status: finalDbStatus,
      is_delivered: mapped.isDelivered,
      delivered_at: mapped.isDelivered
        ? existingRes.data.delivered_at ?? new Date().toISOString()
        : null,
      issue_date: parsed.data.issueDate,
      due_date: parsed.data.dueDate,
      tax_rate: totals.taxRate,
      discount_type: totals.discountType,
      discount_value: totals.discountValue,
      subtotal: totals.subtotal,
      discount_total: totals.discountTotal,
      tax_amount: totals.taxAmount,
      total: totals.total,
      notes: parsed.data.notes || null,
      client_snapshot: clientSnapshot,
      sent_at:
        finalDbStatus !== "draft"
          ? existingRes.data.sent_at ?? new Date().toISOString()
          : null,
    })
    .eq("id", id)
    .eq("company_id", ctx.companyId);

  if (updateError) {
    return { ok: false, error: "Impossible de mettre à jour cette facture." };
  }

  // Remplacement atomique des lignes
  await supabase
    .from("invoice_items")
    .delete()
    .eq("invoice_id", id)
    .eq("company_id", ctx.companyId);

  const itemRows = parsed.data.items.map((line, index) => ({
    company_id: ctx.companyId,
    invoice_id: id,
    position: index,
    description: line.description,
    quantity: line.quantity,
    unit_price: line.unitPrice,
    line_total: computeLineTotal(line.quantity, line.unitPrice),
  }));

  const { error: itemsError } = await supabase
    .from("invoice_items")
    .insert(itemRows);

  if (itemsError) {
    return { ok: false, error: "Impossible de mettre à jour les lignes." };
  }

  const productsRes = await rememberProductsAction(
    parsed.data.items.map((l) => ({
      description: l.description,
      unitPrice: l.unitPrice,
    }))
  );

  const hydrated = await loadInvoiceById(ctx.companyId, id);
  if (!hydrated) {
    return { ok: false, error: "Facture introuvable après mise à jour." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);

  return {
    ok: true,
    invoice: hydrated,
    products: productsRes.ok ? productsRes.products : undefined,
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
      await supabase.from("payments").insert({
        company_id: ctx.companyId,
        invoice_id: id,
        amount: missing,
        method: "Espèces",
        paid_on: getTodayISO(),
        note: "Soldée par changement de statut",
        created_by: ctx.userId,
      });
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
  const { error } = await supabase
    .from("invoices")
    .delete()
    .eq("id", id)
    .eq("company_id", ctx.companyId);

  if (error) {
    return { ok: false, error: "Impossible de supprimer cette facture." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  return { ok: true };
}
