import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CREDIT_PACKS,
  INVOICE_CREDIT_COST,
  WELCOME_CREDITS,
  SUBSCRIPTION_PLANS,
  formatSubscriptionEnd,
  getCreditPack,
  getOffer,
  invoicesForCredits,
  isInsufficientCreditsError,
} from "@/lib/credits";
import {
  canonicalJson,
  createMaketouCart,
  getMaketouCart,
  isMaketouRedirectOrigin,
  splitCustomerName,
  verifyMaketouSignature,
} from "@/lib/maketou";

const config = { apiKey: "k", productId: "prod" };
const CART = "fd2d91d7-20d2-4b86-b067-d474fb0d1e60";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const stubFetch = (body: unknown, status = 200) => {
  const mock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
};

describe("Règles de crédits", () => {
  it("reste synchronisé avec la migration SQL", () => {
    const sql = readFileSync(
      "supabase/migrations/202612290001_credits.sql",
      "utf8"
    );
    const subscriptions = readFileSync(
      "supabase/migrations/202612290003_subscriptions.sql",
      "utf8"
    );
    expect(subscriptions).toContain(
      `v_cost constant integer := ${INVOICE_CREDIT_COST};`
    );
    expect(sql).toContain(`values (new.id, ${WELCOME_CREDITS})`);
    expect(sql).toContain(`select id, ${WELCOME_CREDITS} from public.companies`);
  });

  it("calcule le nombre de factures possibles", () => {
    expect(invoicesForCredits(5)).toBe(1);
    expect(invoicesForCredits(1)).toBe(0);
    expect(invoicesForCredits(60)).toBe(20);
  });

  it("n'accepte que les packs connus, à prix entier", () => {
    expect(getCreditPack("inconnu")).toBeUndefined();
    for (const pack of CREDIT_PACKS) {
      expect(Number.isInteger(pack.amount) && pack.amount > 0).toBe(true);
    }
  });

  it("distingue abonnements et packs, sans identifiant commun", () => {
    expect(SUBSCRIPTION_PLANS.map((plan) => plan.days)).toEqual([1, 7, 30]);
    expect(getOffer("weekly")).toMatchObject({ credits: 0, subscriptionDays: 7 });
    expect(getOffer("pro")).toMatchObject({ credits: 60, subscriptionDays: null });
    expect(getOffer("inconnu")).toBeUndefined();
    const ids = [...CREDIT_PACKS, ...SUBSCRIPTION_PLANS].map((offer) => offer.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("affiche la fin d'abonnement à l'heure de Dakar", () => {
    expect(formatSubscriptionEnd("2027-01-05T14:30:00+00:00")).toBe(
      "05/01/2027 à 14:30"
    );
  });

  it("reconnaît l'erreur de crédits insuffisants", () => {
    expect(isInsufficientCreditsError({ message: "INSUFFICIENT_CREDITS" })).toBe(true);
    expect(isInsufficientCreditsError({ message: "autre" })).toBe(false);
    expect(isInsufficientCreditsError(null)).toBe(false);
  });
});

describe("Webhook Maketou", () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const now = 1_760_004_300;
  const body = { status: "completed", id: "c1", meta: { b: 1, a: "é" } };
  const sign = (payload: unknown, t = now) =>
    `t=${t},v1=${crypto
      .sign(null, Buffer.from(`${t}.${canonicalJson(payload)}`), privateKey)
      .toString("base64")}`;

  it("produit un JSON canonique à clés triées", () => {
    expect(canonicalJson(body)).toBe(
      '{"id":"c1","meta":{"a":"é","b":1},"status":"completed"}'
    );
    expect(canonicalJson([null, 1, { b: true, a: [] }])).toBe(
      '[null,1,{"a":[],"b":true}]'
    );
  });

  it("accepte une signature valide, quel que soit l'ordre des clés", () => {
    const reordered = { meta: { a: "é", b: 1 }, id: "c1", status: "completed" };
    expect(verifyMaketouSignature(reordered, sign(body), pem, now)).toBe(true);
  });

  it("refuse un contenu modifié, trop ancien ou mal signé", () => {
    expect(verifyMaketouSignature({ ...body, id: "c2" }, sign(body), pem, now)).toBe(false);
    expect(verifyMaketouSignature(body, sign(body), pem, now + 301)).toBe(false);
    expect(verifyMaketouSignature(body, "t=1,v1=abc", pem, 1)).toBe(false);
    expect(verifyMaketouSignature(body, null, pem, now)).toBe(false);
    expect(verifyMaketouSignature(body, sign(body), "clé invalide", now)).toBe(false);
  });
});

describe("Panier Maketou", () => {
  const params = {
    amount: 7500,
    customerEmail: "awa@example.com",
    customerName: "Awa",
    redirectUrl: "https://app.test/credits?achat=p1",
    meta: { purchaseId: "p1" },
  };

  it("complète le nom du client", () => {
    expect(splitCustomerName("Awa Ndiaye Fall", "a@b.c")).toEqual({
      firstName: "Awa",
      lastName: "Ndiaye Fall",
    });
    expect(splitCustomerName("", "awa@b.c")).toEqual({
      firstName: "awa",
      lastName: "-",
    });
  });

  it("envoie le prix du pack et retourne la page de paiement", async () => {
    const mock = stubFetch(
      { cart: { id: CART }, redirectUrl: "https://pay.test/c1" },
      201
    );
    expect(await createMaketouCart(params, config)).toEqual({
      ok: true,
      cartId: CART,
      checkoutUrl: "https://pay.test/c1",
    });
    const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      productDocumentId: "prod",
      customerPrice: 7500,
      email: "awa@example.com",
      firstName: "Awa",
      lastName: "-",
      redirectURL: "https://app.test/credits?achat=p1",
      meta: { purchaseId: "p1" },
    });
  });

  it("signale un refus de Maketou", async () => {
    stubFetch({ code: "INVALID_PRODUCT", message: "Indisponible" }, 400);
    expect(await createMaketouCart(params, config)).toEqual({
      ok: false,
      code: "INVALID_PRODUCT",
      error: "INVALID_PRODUCT (400) Indisponible",
    });
  });

  it("ne journalise jamais les données du client", async () => {
    stubFetch(
      {
        message: [
          {
            property: "email",
            constraints: { isEmail: "email must be an email" },
            value: "awa@example.com",
            target: { phone: "+221771234567" },
          },
        ],
      },
      422
    );
    expect(await createMaketouCart(params, config)).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
      error: "VALIDATION_ERROR (422) email : isEmail",
    });
  });

  it("refuse un panier sans identifiant exploitable", async () => {
    stubFetch({ cart: { id: "c1" }, redirectUrl: "https://pay.test" }, 201);
    expect((await createMaketouCart(params, config)).ok).toBe(false);
  });

  it("lit l'état du panier et le relie à l'achat", async () => {
    stubFetch({ id: CART, status: "completed", meta: { purchaseId: "p1" } });
    expect(await getMaketouCart(CART, config)).toEqual({
      ok: true,
      status: "completed",
      purchaseId: "p1",
    });
  });

  it("classe les erreurs sans jamais les prendre pour un paiement", async () => {
    const codeOf = async (body: unknown, status = 200) => {
      stubFetch(body, status);
      const res = await getMaketouCart(CART, config);
      return res.ok ? "OK" : res.code;
    };
    expect(await codeOf({ id: CART, status: "autre" })).toBe("UNKNOWN_STATUS");
    expect(await codeOf({ id: "x", status: "completed" })).toBe("OUTAGE");
    expect(await codeOf({ code: "X" }, 503)).toBe("OUTAGE");
    expect(await codeOf({}, 401)).toBe("INVALID_API_KEY");
    expect(await codeOf({}, 404)).toBe("CART_NOT_FOUND");
    expect(await codeOf({}, 429)).toBe("RATE_LIMITED");
    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 200 }));
    expect(await getMaketouCart(CART, config)).toMatchObject({ code: "OUTAGE" });
  });

  it("refuse localhost comme adresse de retour", () => {
    expect(isMaketouRedirectOrigin("http://localhost:3000")).toBe(false);
    expect(isMaketouRedirectOrigin("http://127.0.0.1:3000")).toBe(false);
    expect(isMaketouRedirectOrigin("http://localtest.me:3000")).toBe(true);
  });
});
