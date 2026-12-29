import crypto from "node:crypto";
import { reconcileCreditPurchases } from "@/lib/data/credit-purchases";
import { getMaketouConfig } from "@/lib/maketou";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

function isAuthorized(header: string | null, secret: string): boolean {
  const hash = (value: string) =>
    crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(hash(header ?? ""), hash(`Bearer ${secret}`));
}

/**
 * Vérification planifiée des achats en attente (voir vercel.json).
 * Vercel envoie `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return Response.json({ error: "Not configured" }, { status: 503 });
  }
  if (!isAuthorized(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const config = getMaketouConfig();
  const admin = createAdminClient();
  if (!config || !admin) {
    return Response.json({ error: "Not configured" }, { status: 503 });
  }

  const summary = await reconcileCreditPurchases(admin, config);
  console.info("[credits] vérification planifiée :", summary);
  return Response.json(summary, { status: summary.stopped ? 503 : 200 });
}
