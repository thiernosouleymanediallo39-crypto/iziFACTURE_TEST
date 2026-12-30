import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "app-abc123-equipe.vercel.app" }),
}));

import { resolvePublicOrigin } from "@/lib/app-origin";

afterEach(() => vi.unstubAllEnvs());

describe("Adresse envoyée aux clients", () => {
  it("utilise le domaine officiel, pas l'adresse protégée du déploiement", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.vercel.app");
    expect(await resolvePublicOrigin()).toBe("https://app.vercel.app");
  });

  it("garde l'adresse de la requête hors production", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.vercel.app");
    expect(await resolvePublicOrigin()).toBe(
      "https://app-abc123-equipe.vercel.app"
    );
  });
});
