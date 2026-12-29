import crypto from "node:crypto";

/**
 * Jeton impossible à deviner du lien public d'une facture. Il est stable : un
 * même lien ouvre toujours le dernier PDF envoyé au client.
 */
export function createInvoiceShareToken(
  invoiceId: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`invoice-pdf:${invoiceId}`)
    .digest("base64url")
    .slice(0, 32);
}

export function isInvoiceShareToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{32}$/.test(token);
}
