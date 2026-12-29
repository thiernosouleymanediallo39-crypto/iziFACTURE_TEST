import "server-only";
import { createInvoiceShareToken } from "@/lib/invoice-share";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "invoice-pdfs";

function getStore() {
  const admin = createAdminClient();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  return admin && secret
    ? { bucket: admin.storage.from(BUCKET), secret }
    : null;
}

/** Enregistre le PDF et retourne le jeton du lien. Un nouvel envoi le remplace. */
export async function storeInvoicePdf(
  invoiceId: string,
  bytes: Uint8Array
): Promise<string | null> {
  const store = getStore();
  if (!store) return null;
  const token = createInvoiceShareToken(invoiceId, store.secret);
  const { error } = await store.bucket.upload(`${token}.pdf`, bytes, {
    contentType: "application/pdf",
    upsert: true,
  });
  if (error) {
    console.error("[invoice-pdfs] upload:", error.message);
    return null;
  }
  return token;
}

export async function readInvoicePdf(token: string): Promise<Blob | null> {
  const { data } = (await getStore()?.bucket.download(`${token}.pdf`)) ?? {};
  return data ?? null;
}

export async function removeInvoicePdf(invoiceId: string): Promise<void> {
  const store = getStore();
  if (!store) return;
  const token = createInvoiceShareToken(invoiceId, store.secret);
  const { error } = await store.bucket.remove([`${token}.pdf`]);
  if (error) console.error("[invoice-pdfs] remove:", error.message);
}
