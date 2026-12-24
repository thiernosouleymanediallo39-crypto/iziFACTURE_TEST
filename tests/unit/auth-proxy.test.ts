import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getClaimsMock, createServerClientMock } = vi.hoisted(() => ({
  getClaimsMock: vi.fn(),
  createServerClientMock: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: createServerClientMock,
}));

import { updateSession } from "@/lib/supabase/proxy";

describe("updateSession (Next.js 16 Proxy + @supabase/ssr)", () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const originalAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    createServerClientMock.mockImplementation(
      (
        _url: string,
        _key: string,
        options: {
          cookies: {
            setAll?: (
              cookies: { name: string; value: string; options?: Record<string, unknown> }[],
              headers: Record<string, string>
            ) => void;
          };
        }
      ) => ({
        auth: {
          getClaims: async () => getClaimsMock(options.cookies.setAll),
        },
      })
    );
  });

  afterEach(() => {
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;

    if (originalKey === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalKey;

    if (originalAnonKey === undefined)
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalAnonKey;
  });

  it("redirige en mode fail-closed vers /login si Supabase n'est pas configuré", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const req = new NextRequest("http://localhost:3000/dashboard");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(createServerClientMock).not.toHaveBeenCalled();
  });

  it("redirige un visiteur non connecté hors des routes protégées en conservant ?next", async () => {
    getClaimsMock.mockResolvedValue({ data: null, error: null });

    const req = new NextRequest("http://localhost:3000/invoices/new?client=c1");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Finvoices%2Fnew%3Fclient%3Dc1"
    );
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("n'ajoute pas ?next=/dashboard lors de la redirection depuis /dashboard", async () => {
    getClaimsMock.mockResolvedValue({ data: null, error: null });

    const req = new NextRequest("http://localhost:3000/dashboard");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("autorise un utilisateur authentifié et applique les cookies et en-têtes CDN de setAll", async () => {
    getClaimsMock.mockImplementation(
      async (
        setAll?: (
          cookies: { name: string; value: string; options?: Record<string, unknown> }[],
          headers: Record<string, string>
        ) => void
      ) => {
        // Premier appel avec les en-têtes anti-cache (@supabase/ssr >= 0.10)
        setAll?.(
          [{ name: "sb-auth-token.0", value: "token-part-0", options: { path: "/" } }],
          {
            "Cache-Control":
              "private, no-cache, no-store, must-revalidate, max-age=0",
            Expires: "0",
            Pragma: "no-cache",
          }
        );
        // Second appel avec headers vides (comportement documenté de @supabase/ssr)
        setAll?.(
          [{ name: "sb-auth-token.1", value: "token-part-1", options: { path: "/" } }],
          {}
        );

        return { data: { claims: { sub: "user-123" } }, error: null };
      }
    );

    const req = new NextRequest("http://localhost:3000/invoices");
    const res = await updateSession(req);

    expect(res.status).toBe(200);
    expect(res.cookies.get("sb-auth-token.0")?.value).toBe("token-part-0");
    expect(res.cookies.get("sb-auth-token.1")?.value).toBe("token-part-1");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("expires")).toBe("0");
    expect(res.headers.get("pragma")).toBe("no-cache");
  });

  it("redirige un utilisateur déjà connecté hors de /login en bloquant les Open Redirects", async () => {
    getClaimsMock.mockImplementation(
      async (
        setAll?: (
          cookies: { name: string; value: string; options?: Record<string, unknown> }[],
          headers: Record<string, string>
        ) => void
      ) => {
        setAll?.(
          [{ name: "sb-refreshed.0", value: "part-0", options: { path: "/" } }],
          {
            "Cache-Control": "private, no-store",
            Pragma: "no-cache",
          }
        );
        setAll?.(
          [{ name: "sb-refreshed.1", value: "part-1", options: { path: "/" } }],
          {}
        );
        return { data: { claims: { sub: "user-123" } }, error: null };
      }
    );

    const req = new NextRequest("http://localhost:3000/login?next=//evil.com");
    const res = await updateSession(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/dashboard");
    expect(res.cookies.get("sb-refreshed.0")?.value).toBe("part-0");
    expect(res.cookies.get("sb-refreshed.1")?.value).toBe("part-1");
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("laisse accéder à /reset-password même avec une session de récupération active", async () => {
    getClaimsMock.mockResolvedValue({
      data: { claims: { sub: "user-recovery" } },
      error: null,
    });

    const req = new NextRequest("http://localhost:3000/reset-password");
    const res = await updateSession(req);

    expect(res.status).toBe(200);
  });

  it("laisse passer les routes publiques sans redirection", async () => {
    getClaimsMock.mockResolvedValue({ data: null, error: null });

    for (const path of ["/auth/callback?code=abc", "/auth/confirm", "/i/pub-uuid"]) {
      const req = new NextRequest(`http://localhost:3000${path}`);
      const res = await updateSession(req);
      expect(res.status).toBe(200);
    }
  });
});
