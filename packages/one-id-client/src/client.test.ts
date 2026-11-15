import { describe, expect, it, vi } from "vitest";
import { createOneIdClient, OneIdError, memoryTokenStore, type OneIdSession } from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const sessionBody = {
  access_token: "tok-1",
  refresh_token: "ref-1",
  expires_in: 3600,
  user: { id: "user-1", email: "Test@example.com" },
};

describe("one-id-client", () => {
  it("signIn stocke la session et envoie la clé publishable", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(sessionBody));
    const client = createOneIdClient({ supabaseUrl: "https://x.supabase.co/", anonKey: "anon", fetchFn });
    const s = await client.signIn("Test@example.com", "secret");
    expect(s.userId).toBe("user-1");
    const [url, init] = fetchFn.mock.calls[0]! as unknown as [string, RequestInit];
    expect(url).toBe("https://x.supabase.co/auth/v1/token?grant_type=password");
    expect(new Headers(init.headers).get("apikey")).toBe("anon");
  });

  it("rpc déballe l'enveloppe { ok, data, error } et refuse sans session", async () => {
    const store = memoryTokenStore();
    const sess: OneIdSession = { accessToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3_600_000, userId: "u", email: null };
    store.set(sess);
    const fetchFn = vi.fn(async () => jsonResponse({ ok: true, data: [{ id: "p1" }], error: null }));
    const client = createOneIdClient({ supabaseUrl: "https://x.supabase.co", anonKey: "anon", fetchFn, tokenStore: store });
    await expect(client.listProjects()).resolves.toEqual([{ id: "p1" }]);

    const anon = createOneIdClient({ supabaseUrl: "https://x.supabase.co", anonKey: "anon", fetchFn });
    await expect(anon.listProjects()).rejects.toBeInstanceOf(OneIdError);
  });

  it("rpc transforme ok:false en OneIdError codée", async () => {
    const store = memoryTokenStore();
    store.set({ accessToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3_600_000, userId: "u", email: null });
    const fetchFn = vi.fn(async () => jsonResponse({ ok: false, data: null, error: { code: "no_access", message: "Non." } }));
    const client = createOneIdClient({ supabaseUrl: "https://x.supabase.co", anonKey: "anon", fetchFn, tokenStore: store });
    await expect(client.listProjects()).rejects.toMatchObject({ code: "no_access" });
  });

  it("signOut vide le magasin même si le réseau échoue", async () => {
    const store = memoryTokenStore();
    store.set({ accessToken: "tok", refreshToken: "ref", expiresAt: Date.now() + 3_600_000, userId: "u", email: null });
    const fetchFn = vi.fn(async () => {
      throw new Error("offline");
    });
    const client = createOneIdClient({ supabaseUrl: "https://x.supabase.co", anonKey: "anon", fetchFn, tokenStore: store });
    await client.signOut();
    expect(store.get()).toBeNull();
  });
});
