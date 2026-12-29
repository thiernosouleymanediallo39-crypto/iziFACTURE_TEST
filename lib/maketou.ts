import crypto from "node:crypto";

/**
 * Adaptateur Maketou (https://docs-api.maketou.com). Serveur uniquement.
 * Maketou n'a pas de mode test : chaque paiement est réel.
 */
const MAKETOU_API_URL = "https://api.maketou.net/api/v1/stores/cart";
const FETCH_TIMEOUT_MS = 15_000;
const WEBHOOK_MAX_AGE_SECONDS = 300;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MaketouConfig {
  apiKey: string;
  /** Produit publié en « Prix libre » : le prix du pack est envoyé à chaque achat. */
  productId: string;
}

export function getMaketouConfig(): MaketouConfig | null {
  const apiKey = process.env.MAKETOU_API_KEY?.trim();
  const productId = process.env.MAKETOU_PRODUCT_ID?.trim();
  if (!apiKey || !productId) return null;
  // Erreurs de copier-coller : espace, guillemet ou commentaire après la valeur.
  if (!/^[\x21-\x7E]+$/.test(apiKey) || /["'#]/.test(apiKey)) {
    console.error("[maketou] MAKETOU_API_KEY contient un caractère invalide.");
    return null;
  }
  return { apiKey, productId };
}

/** Maketou refuse les adresses de retour en localhost (erreur 422). */
export function isMaketouRedirectOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return hostname.includes(".") && hostname !== "127.0.0.1";
  } catch {
    return false;
  }
}

/** Maketou exige un prénom ET un nom : « - » remplace un nom absent. */
export function splitCustomerName(
  fullName: string,
  email: string
): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: email.split("@")[0] || "Client", lastName: "-" };
  }
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") || "-" };
}

/**
 * INVALID_API_KEY : clé refusée. OUTAGE : Maketou injoignable ou réponse illisible.
 * Les autres codes viennent de Maketou (INVALID_PRODUCT…).
 */
export interface MaketouFailure {
  ok: false;
  code: string;
  /** Message sans donnée personnelle, destiné aux journaux. */
  error: string;
}

/** Garde le nom des champs refusés, jamais leurs valeurs (données du client). */
function describeMessage(message: unknown): string {
  if (typeof message === "string") {
    return message
      .replace(/\S+@\S+/g, "[email]")
      .replace(/\+?\d[\d\s.-]{7,}\d/g, "[numéro]")
      .slice(0, 200);
  }
  if (!Array.isArray(message)) return "";
  return message
    .map((item: { property?: string; constraints?: Record<string, string> }) =>
      [item?.property, Object.keys(item?.constraints ?? {}).join(", ")]
        .filter(Boolean)
        .join(" : ")
    )
    .join(" ; ")
    .slice(0, 200);
}

async function maketouRequest(
  path: string,
  apiKey: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<{ ok: true; json: Record<string, unknown> } | MaketouFailure> {
  let res: Response;
  let json: Record<string, unknown> | null = null;
  try {
    res = await fetch(`${MAKETOU_API_URL}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    });
    const parsed: unknown = await res.json().catch(() => null);
    if (parsed && typeof parsed === "object") {
      json = parsed as Record<string, unknown>;
    }
  } catch (err) {
    return {
      ok: false,
      code: "OUTAGE",
      error: `OUTAGE ${err instanceof Error ? err.name : ""}`.trim(),
    };
  }
  if (res.ok && json) return { ok: true, json };

  // Le statut HTTP prime sur le code du corps, qui n'est pas toujours présent.
  const { status } = res;
  let code: string;
  if (res.ok || status >= 500) code = "OUTAGE";
  else if (status === 401 || status === 403) code = "INVALID_API_KEY";
  else if (status === 404) code = "CART_NOT_FOUND";
  else if (status === 429) code = "RATE_LIMITED";
  else code = typeof json?.code === "string" ? json.code : "VALIDATION_ERROR";
  return {
    ok: false,
    code,
    error: `${code} (${status}) ${describeMessage(json?.message)}`.trim(),
  };
}

export interface CreateCartParams {
  amount: number;
  customerEmail: string;
  customerName: string;
  redirectUrl: string;
  /** Absente en local : Maketou doit pouvoir joindre cette adresse. */
  webhookUrl?: string;
  meta: Record<string, string>;
}

export async function createMaketouCart(
  params: CreateCartParams,
  config: MaketouConfig
): Promise<{ ok: true; cartId: string; checkoutUrl: string } | MaketouFailure> {
  const res = await maketouRequest("/checkout", config.apiKey, {
    method: "POST",
    body: JSON.stringify({
      productDocumentId: config.productId,
      customerPrice: params.amount,
      email: params.customerEmail,
      ...splitCustomerName(params.customerName, params.customerEmail),
      redirectURL: params.redirectUrl,
      webhookUrl: params.webhookUrl,
      meta: params.meta,
    }),
  });
  if (!res.ok) return res;

  const cartId = (res.json.cart as { id?: unknown } | undefined)?.id;
  const checkoutUrl = res.json.redirectUrl;
  // Sans identifiant exploitable, le paiement ne pourrait jamais être vérifié.
  if (
    typeof cartId !== "string" ||
    !UUID.test(cartId) ||
    typeof checkoutUrl !== "string" ||
    !checkoutUrl.startsWith("https://")
  ) {
    return {
      ok: false,
      code: "OUTAGE",
      error: "Réponse inattendue à la création du panier",
    };
  }
  return { ok: true, cartId, checkoutUrl };
}

const CART_STATUSES = [
  "waiting_payment",
  "completed",
  "abandoned",
  "payment_failed",
] as const;
export type MaketouCartStatus = (typeof CART_STATUSES)[number];

/** État réel d'un panier : seule source fiable pour créditer un compte. */
export async function getMaketouCart(
  cartId: string,
  config: MaketouConfig,
  timeoutMs?: number
): Promise<
  | { ok: true; status: MaketouCartStatus; purchaseId: string | null }
  | MaketouFailure
> {
  if (!UUID.test(cartId)) {
    return { ok: false, code: "CART_NOT_FOUND", error: "Identifiant invalide" };
  }
  const res = await maketouRequest(`/${cartId}`, config.apiKey, {}, timeoutMs);
  if (!res.ok) return res;

  const { id, status, meta } = res.json;
  if (typeof id !== "string" || id.toLowerCase() !== cartId.toLowerCase()) {
    return { ok: false, code: "OUTAGE", error: "Panier retourné différent" };
  }
  const known = CART_STATUSES.find((value) => value === status);
  if (!known) {
    return { ok: false, code: "UNKNOWN_STATUS", error: `Statut : ${status}` };
  }
  const purchaseId = (meta as { purchaseId?: unknown } | null | undefined)
    ?.purchaseId;
  return {
    ok: true,
    status: known,
    purchaseId: typeof purchaseId === "string" ? purchaseId : null,
  };
}

/** Clé publique de signature des webhooks (commune à toutes les boutiques). */
export async function fetchMaketouSigningKey(): Promise<string | null> {
  try {
    const res = await fetch(`${MAKETOU_API_URL}/webhook-signing-key`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { publicKey?: string };
    return json.publicKey ?? null;
  } catch {
    return null;
  }
}

/** JSON à clés triées et sans espaces, tel que signé par Maketou. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`);
  return `{${entries.join(",")}}`;
}

/** Vérifie `X-Cart-Signature: t=<unix>,v1=<signature Ed25519 en base64>`. */
export function verifyMaketouSignature(
  body: unknown,
  header: string | null,
  publicKeyPem: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): boolean {
  const timestamp = header?.match(/(?:^|,)\s*t=(\d+)/)?.[1];
  const signature = header?.match(/(?:^|,)\s*v1=([^,\s]+)/)?.[1];
  if (!timestamp || !signature) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > WEBHOOK_MAX_AGE_SECONDS) {
    return false;
  }
  try {
    return crypto.verify(
      null,
      Buffer.from(`${timestamp}.${canonicalJson(body)}`),
      crypto.createPublicKey(publicKeyPem),
      Buffer.from(signature, "base64")
    );
  } catch {
    return false;
  }
}
