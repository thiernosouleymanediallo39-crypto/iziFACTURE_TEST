"use server";

import { revalidatePath } from "next/cache";
import { getActiveCompanyContext, mapClientRow } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeText,
  type ClientFormPayload,
  type ClientRecord,
} from "@/lib/types";
import { clientSchema } from "@/lib/validation/schemas";

export async function createClientAction(
  payload: ClientFormPayload
): Promise<
  | { ok: true; client: ClientRecord }
  | { ok: false; error: string; existing?: ClientRecord }
> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = clientSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Veuillez vérifier les informations du client.",
    };
  }

  if (!parsed.data.email && !parsed.data.phone) {
    return {
      ok: false,
      error: "Renseignez au moins un numéro de téléphone ou un email.",
    };
  }

  const supabase = await createClient();

  // Détection de doublon sur les clients actifs de l'entreprise
  const { data: existingRows } = await supabase
    .from("clients")
    .select("*")
    .eq("company_id", ctx.companyId)
    .is("archived_at", null);

  const normName = normalizeText(parsed.data.name);
  const normEmail = normalizeText(parsed.data.email);

  const duplicate = (existingRows ?? []).find((row) => {
    if (normName && normalizeText(row.name) === normName) return true;
    if (normEmail && row.email && normalizeText(row.email) === normEmail) {
      return true;
    }
    return false;
  });

  if (duplicate) {
    const mapped = mapClientRow(duplicate);
    return {
      ok: false,
      error: `Le client « ${mapped.name} »${mapped.email ? ` (${mapped.email})` : ""} existe déjà dans votre répertoire.`,
      existing: mapped,
    };
  }

  const { data: inserted, error } = await supabase
    .from("clients")
    .insert({
      company_id: ctx.companyId,
      type: parsed.data.type,
      name: parsed.data.name,
      contact_name: parsed.data.contactName || null,
      email: parsed.data.email,
      phone: parsed.data.phone,
      address: parsed.data.address,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      error: "Impossible d'enregistrer ce client. Veuillez réessayer.",
    };
  }

  revalidatePath("/clients");
  revalidatePath("/dashboard");
  revalidatePath("/invoices/new");

  return { ok: true, client: mapClientRow(inserted) };
}

export async function updateClientAction(
  id: string,
  payload: ClientFormPayload
): Promise<{ ok: true; client: ClientRecord } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = clientSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Veuillez vérifier les informations du client.",
    };
  }

  if (!parsed.data.email && !parsed.data.phone) {
    return {
      ok: false,
      error: "Renseignez au moins un numéro de téléphone ou un email.",
    };
  }

  const supabase = await createClient();

  const { data: existingRows } = await supabase
    .from("clients")
    .select("*")
    .eq("company_id", ctx.companyId)
    .is("archived_at", null)
    .neq("id", id);

  const normName = normalizeText(parsed.data.name);
  const normEmail = normalizeText(parsed.data.email);

  const duplicate = (existingRows ?? []).find((row) => {
    if (normName && normalizeText(row.name) === normName) return true;
    if (normEmail && row.email && normalizeText(row.email) === normEmail) {
      return true;
    }
    return false;
  });

  if (duplicate) {
    return {
      ok: false,
      error: `Un autre client « ${duplicate.name} » utilise déjà ce nom ou cet email.`,
    };
  }

  const { data: updated, error } = await supabase
    .from("clients")
    .update({
      type: parsed.data.type,
      name: parsed.data.name,
      contact_name: parsed.data.contactName || null,
      email: parsed.data.email,
      phone: parsed.data.phone,
      address: parsed.data.address,
    })
    .eq("id", id)
    .eq("company_id", ctx.companyId)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      error: "Impossible de mettre à jour ce client.",
    };
  }

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/invoices");

  return { ok: true, client: mapClientRow(updated) };
}

export async function deleteClientAction(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();

  // Archivage logique pour préserver l'intégrité des factures historiques
  const { error } = await supabase
    .from("clients")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", ctx.companyId);

  if (error) {
    return {
      ok: false,
      error: "Impossible de supprimer ce client.",
    };
  }

  revalidatePath("/clients");
  revalidatePath("/dashboard");
  return { ok: true };
}
