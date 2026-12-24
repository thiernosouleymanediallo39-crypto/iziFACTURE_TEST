"use server";

import { revalidatePath } from "next/cache";
import {
  getActiveCompanyContext,
  mapCompanyRow,
  resolveLogoUrl,
} from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import type { CompanySettings } from "@/lib/types";
import { companySettingsSchema } from "@/lib/validation/schemas";

const DATA_URL_REGEX = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 Mo

function extFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "png";
}

export async function saveCompanySettingsAction(
  payload: CompanySettings
): Promise<
  { ok: true; company: CompanySettings } | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = companySettingsSchema.safeParse({
    name: payload.name,
    legalForm: payload.legalForm,
    email: payload.email,
    phone: payload.phone,
    address: payload.address,
    city: payload.city,
    country: payload.country,
    currency: payload.currency,
    taxIdLabel: payload.taxIdLabel,
    taxId: payload.taxId,
    rccm: payload.rccm,
    invoicePrefix: (payload.invoicePrefix || "FAC").trim().toUpperCase(),
    defaultTaxRate: Number(payload.defaultTaxRate) || 0,
    defaultPaymentTermsDays: Math.round(
      Number(payload.defaultPaymentTermsDays) || 0
    ),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Certains paramètres de l'entreprise sont invalides.",
    };
  }

  const supabase = await createClient();
  let nextLogoPath: string | null = ctx.companyRow.logo_path;

  // Gestion du logo sur Supabase Storage (bucket `logos`)
  if (payload.logoDataUrl === null) {
    if (ctx.companyRow.logo_path) {
      await supabase.storage
        .from("logos")
        .remove([ctx.companyRow.logo_path]);
    }
    nextLogoPath = null;
  } else if (payload.logoDataUrl.startsWith("data:")) {
    const match = DATA_URL_REGEX.exec(payload.logoDataUrl);
    if (!match) {
      return {
        ok: false,
        error: "Format de logo non pris en charge (PNG, JPEG ou WEBP uniquement).",
      };
    }

    const mimeType = match[1];
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.byteLength > MAX_LOGO_BYTES) {
      return {
        ok: false,
        error: "Le logo dépasse la limite autorisée de 2 Mo.",
      };
    }

    const filePath = `${ctx.companyId}/logo-${Date.now()}.${extFromMime(mimeType)}`;
    const { error: uploadError } = await supabase.storage
      .from("logos")
      .upload(filePath, buffer, {
        contentType: mimeType,
        upsert: true,
      });

    if (uploadError) {
      return {
        ok: false,
        error: "Impossible d'envoyer le logo sur Supabase Storage.",
      };
    }

    if (ctx.companyRow.logo_path && ctx.companyRow.logo_path !== filePath) {
      await supabase.storage
        .from("logos")
        .remove([ctx.companyRow.logo_path]);
    }
    nextLogoPath = filePath;
  }

  const { data: updated, error } = await supabase
    .from("companies")
    .update({
      name: parsed.data.name,
      legal_form: parsed.data.legalForm,
      email: parsed.data.email,
      phone: parsed.data.phone,
      address: parsed.data.address,
      city: parsed.data.city,
      country: parsed.data.country,
      currency: parsed.data.currency.toUpperCase(),
      tax_id_label: parsed.data.taxIdLabel || "NINEA",
      tax_id: parsed.data.taxId,
      rccm: parsed.data.rccm,
      logo_path: nextLogoPath,
      invoice_prefix: parsed.data.invoicePrefix.toUpperCase(),
      default_tax_rate: parsed.data.defaultTaxRate,
      default_payment_terms_days: parsed.data.defaultPaymentTermsDays,
      wave_number: (payload.waveNumber ?? "").trim(),
      orange_money_number: (payload.orangeMoneyNumber ?? "").trim(),
      free_money_number: (payload.freeMoneyNumber ?? "").trim(),
      bank_details: (payload.bankDetails ?? "").trim(),
      default_notes: (payload.defaultNotes ?? "").trim(),
    })
    .eq("id", ctx.companyId)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      error: "Impossible d'enregistrer les paramètres de l'entreprise.",
    };
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/invoices");

  const logoUrl = resolveLogoUrl(supabase, updated.logo_path);
  return { ok: true, company: mapCompanyRow(updated, logoUrl) };
}
