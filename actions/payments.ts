"use server";

import { revalidatePath } from "next/cache";
import {
  INSUFFICIENT_CREDITS_MESSAGE,
  isInsufficientCreditsError,
} from "@/lib/credits";
import {
  getActiveCompanyContext,
  loadInvoiceById,
} from "@/lib/data/workspace";
import { formatMoney } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import type { InvoiceRecord, RecordPaymentPayload } from "@/lib/types";
import { paymentSchema } from "@/lib/validation/schemas";

export async function recordPaymentAction(
  invoiceId: string,
  payload: RecordPaymentPayload
): Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = paymentSchema.safeParse({
    amount: Math.round(Number(payload.amount)),
    method: payload.method,
    paidOn: payload.paidOn,
    note: payload.note ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Les données du paiement sont invalides.",
    };
  }

  const supabase = await createClient();

  const { data: invoice, error: invError } = await supabase
    .from("invoices")
    .select("id, total, amount_paid, status, delivered_at")
    .eq("id", invoiceId)
    .eq("company_id", ctx.companyId)
    .single();

  if (invError || !invoice) {
    return { ok: false, error: "Facture introuvable." };
  }

  if (invoice.status === "cancelled") {
    return {
      ok: false,
      error: "Impossible d'enregistrer un paiement sur une facture annulée.",
    };
  }

  const remaining = Math.max(
    0,
    Number(invoice.total) - Number(invoice.amount_paid)
  );
  if (parsed.data.amount > remaining) {
    return {
      ok: false,
      error: `Le montant ne peut pas dépasser le reste à payer (${formatMoney(remaining, ctx.companyRow.currency)}).`,
    };
  }

  // Encaisser un brouillon l'émet : on le fait d'abord, car le débit des crédits
  // peut être refusé et le paiement ne doit alors pas être enregistré.
  if (invoice.status === "draft") {
    const { error: issueError } = await supabase
      .from("invoices")
      .update({ status: "sent", sent_at: new Date().toISOString() })
      .eq("id", invoiceId)
      .eq("company_id", ctx.companyId);
    if (issueError) {
      return {
        ok: false,
        error: isInsufficientCreditsError(issueError)
          ? INSUFFICIENT_CREDITS_MESSAGE
          : "Impossible d'émettre cette facture.",
      };
    }
  }

  // Le trigger Postgres `payments_sync_invoice_totals` recalcule amount_paid & status
  const { error: insertError } = await supabase.from("payments").insert({
    company_id: ctx.companyId,
    invoice_id: invoiceId,
    amount: parsed.data.amount,
    method: parsed.data.method,
    paid_on: parsed.data.paidOn,
    note: parsed.data.note || null,
    created_by: ctx.userId,
  });

  if (insertError) {
    return {
      ok: false,
      error: "Impossible d'enregistrer ce paiement en base de données.",
    };
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("invoices")
    .update({
      is_delivered: payload.delivered,
      delivered_at: payload.delivered
        ? invoice.delivered_at ?? nowIso
        : null,
    })
    .eq("id", invoiceId)
    .eq("company_id", ctx.companyId);

  await supabase.from("activity_log").insert({
    company_id: ctx.companyId,
    invoice_id: invoiceId,
    actor_id: ctx.userId,
    action: "payment_recorded",
    metadata: {
      amount: parsed.data.amount,
      method: parsed.data.method,
      delivered: payload.delivered,
    },
  });

  const hydrated = await loadInvoiceById(ctx.companyId, invoiceId);
  if (!hydrated) {
    return { ok: false, error: "Impossible de recharger la facture." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${invoiceId}`);

  return { ok: true, invoice: hydrated };
}

export async function deletePaymentAction(
  invoiceId: string,
  paymentId: string
): Promise<{ ok: true; invoice: InvoiceRecord } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("payments")
    .delete()
    .eq("id", paymentId)
    .eq("invoice_id", invoiceId)
    .eq("company_id", ctx.companyId);

  if (error) {
    return { ok: false, error: "Impossible de supprimer ce paiement." };
  }

  const hydrated = await loadInvoiceById(ctx.companyId, invoiceId);
  if (!hydrated) {
    return { ok: false, error: "Facture introuvable." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${invoiceId}`);

  return { ok: true, invoice: hydrated };
}
