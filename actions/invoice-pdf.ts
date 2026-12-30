"use server";

import { z } from "zod";
import { resolvePublicOrigin } from "@/lib/app-origin";
import { storeInvoicePdf } from "@/lib/data/invoice-pdfs";
import { getActiveCompanyId } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";

const MAX_PDF_BYTES = 4 * 1024 * 1024;
const LINK_ERROR = "Impossible de créer le lien du PDF.";

/** Met en ligne le PDF d'une facture et retourne le lien à envoyer au client. */
export async function shareInvoicePdfAction(
  formData: FormData
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const invoiceId = z.uuid().safeParse(formData.get("invoiceId"));
  const file = formData.get("file");
  if (
    !invoiceId.success ||
    !(file instanceof File) ||
    file.size > MAX_PDF_BYTES
  ) {
    return { ok: false, error: LINK_ERROR };
  }

  const ctx = await getActiveCompanyId();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  // Un lien vers un ordinateur local serait inutilisable pour le client.
  const origin = await resolvePublicOrigin();
  if (!origin.startsWith("https://")) {
    return {
      ok: false,
      error: "Le lien du PDF n'est disponible que sur le site en ligne.",
    };
  }

  const supabase = await createClient();
  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, status")
    .eq("id", invoiceId.data)
    .eq("company_id", ctx.companyId)
    .maybeSingle();
  if (!invoice || invoice.status === "draft") {
    return { ok: false, error: LINK_ERROR };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
    return { ok: false, error: LINK_ERROR };
  }

  const token = await storeInvoicePdf(invoice.id, bytes);
  return token
    ? { ok: true, url: `${origin}/i/${token}` }
    : { ok: false, error: LINK_ERROR };
}
