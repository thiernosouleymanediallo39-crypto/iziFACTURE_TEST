import { readInvoicePdf } from "@/lib/data/invoice-pdfs";
import { isInvoiceShareToken } from "@/lib/invoice-share";

/** Lien public envoyé au client : ouvre le PDF de sa facture, sans connexion. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
): Promise<Response> {
  const { token } = await params;
  const pdf = isInvoiceShareToken(token) ? await readInvoicePdf(token) : null;
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
  };
  if (!pdf) {
    return new Response("Cette facture n'est plus disponible.", {
      status: 404,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(pdf, {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="facture.pdf"',
    },
  });
}
