"use server";

import { revalidatePath } from "next/cache";
import { getActiveCompanyContext, mapProductRow } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeText,
  type ProductFormPayload,
  type RememberedProduct,
} from "@/lib/types";
import { productSchema } from "@/lib/validation/schemas";

export async function createProductAction(
  payload: ProductFormPayload
): Promise<
  { ok: true; product: RememberedProduct } | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = productSchema.safeParse({
    description: payload.description,
    lastUnitPrice: Math.max(0, Math.round(Number(payload.lastUnitPrice) || 0)),
    unit: payload.unit?.trim() || "Unité",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Données du produit invalides.",
    };
  }

  const normalized = normalizeText(parsed.data.description);
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("products")
    .select("id, description")
    .eq("company_id", ctx.companyId)
    .eq("normalized_description", normalized)
    .is("archived_at", null)
    .maybeSingle();

  if (existing) {
    return {
      ok: false,
      error: `Le produit « ${existing.description} » existe déjà dans votre catalogue.`,
    };
  }

  const { data: inserted, error } = await supabase
    .from("products")
    .insert({
      company_id: ctx.companyId,
      description: parsed.data.description,
      normalized_description: normalized,
      unit_price: parsed.data.lastUnitPrice,
      unit: parsed.data.unit,
      usage_count: 0,
      last_used_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return {
      ok: false,
      error: "Impossible d'ajouter ce produit au catalogue.",
    };
  }

  revalidatePath("/products");
  return { ok: true, product: mapProductRow(inserted) };
}

export async function updateProductAction(
  id: string,
  payload: ProductFormPayload
): Promise<
  { ok: true; product: RememberedProduct } | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const parsed = productSchema.safeParse({
    description: payload.description,
    lastUnitPrice: Math.max(0, Math.round(Number(payload.lastUnitPrice) || 0)),
    unit: payload.unit?.trim() || "Unité",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? "Données du produit invalides.",
    };
  }

  const normalized = normalizeText(parsed.data.description);
  const supabase = await createClient();

  const { data: duplicate } = await supabase
    .from("products")
    .select("id, description")
    .eq("company_id", ctx.companyId)
    .eq("normalized_description", normalized)
    .is("archived_at", null)
    .neq("id", id)
    .maybeSingle();

  if (duplicate) {
    return {
      ok: false,
      error: `Un autre produit porte déjà le nom « ${duplicate.description} ».`,
    };
  }

  const { data: updated, error } = await supabase
    .from("products")
    .update({
      description: parsed.data.description,
      normalized_description: normalized,
      unit_price: parsed.data.lastUnitPrice,
      unit: parsed.data.unit,
      last_used_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("company_id", ctx.companyId)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      error: "Impossible de mettre à jour ce produit.",
    };
  }

  revalidatePath("/products");
  return { ok: true, product: mapProductRow(updated) };
}

export async function rememberProductsAction(
  items: Array<{ description: string; unitPrice: number }>
): Promise<
  { ok: true; products: RememberedProduct[] } | { ok: false; error: string }
> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée." };
  }

  const cleaned = items
    .map((i) => ({
      description: i.description.trim(),
      normalized: normalizeText(i.description),
      unitPrice: Math.max(0, Math.round(Number(i.unitPrice) || 0)),
    }))
    .filter((i) => i.description.length >= 2 && i.normalized.length >= 2);

  if (cleaned.length === 0) {
    return { ok: true, products: [] };
  }

  const supabase = await createClient();
  const normalizedKeys = Array.from(new Set(cleaned.map((i) => i.normalized)));

  const { data: existingRows } = await supabase
    .from("products")
    .select("*")
    .eq("company_id", ctx.companyId)
    .is("archived_at", null)
    .in("normalized_description", normalizedKeys);

  const existingByNorm = new Map(
    (existingRows ?? []).map((r) => [r.normalized_description, r])
  );

  const nowIso = new Date().toISOString();
  const toInsert: Array<{
    company_id: string;
    description: string;
    normalized_description: string;
    unit_price: number;
    unit: string;
    usage_count: number;
    last_used_at: string;
  }> = [];

  const deduped = new Map<
    string,
    { description: string; unitPrice: number; count: number }
  >();
  for (const item of cleaned) {
    const prev = deduped.get(item.normalized);
    if (prev) {
      prev.count += 1;
      if (item.unitPrice > 0) prev.unitPrice = item.unitPrice;
    } else {
      deduped.set(item.normalized, {
        description: item.description,
        unitPrice: item.unitPrice,
        count: 1,
      });
    }
  }

  const updatePromises: PromiseLike<unknown>[] = [];

  for (const [norm, entry] of deduped.entries()) {
    const existing = existingByNorm.get(norm);
    if (existing) {
      updatePromises.push(
        supabase
          .from("products")
          .update({
            description: entry.description,
            unit_price:
              entry.unitPrice > 0 ? entry.unitPrice : existing.unit_price,
            usage_count: existing.usage_count + entry.count,
            last_used_at: nowIso,
          })
          .eq("id", existing.id)
          .eq("company_id", ctx.companyId)
      );
    } else {
      toInsert.push({
        company_id: ctx.companyId,
        description: entry.description,
        normalized_description: norm,
        unit_price: entry.unitPrice,
        unit: "Unité",
        usage_count: entry.count,
        last_used_at: nowIso,
      });
    }
  }

  if (toInsert.length > 0) {
    await supabase.from("products").insert(toInsert);
  }
  if (updatePromises.length > 0) {
    await Promise.all(updatePromises);
  }

  const { data: allProducts } = await supabase
    .from("products")
    .select("*")
    .eq("company_id", ctx.companyId)
    .is("archived_at", null)
    .order("last_used_at", { ascending: false });

  revalidatePath("/products");
  return {
    ok: true,
    products: (allProducts ?? []).map(mapProductRow),
  };
}

export async function deleteProductAction(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx = await getActiveCompanyContext();
  if (!ctx) {
    return { ok: false, error: "Session expirée. Veuillez vous reconnecter." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .eq("company_id", ctx.companyId);

  if (error) {
    return { ok: false, error: "Impossible de supprimer ce produit." };
  }

  revalidatePath("/products");
  return { ok: true };
}
