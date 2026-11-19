import { beforeEach, describe, expect, it } from "vitest";
import { localStorageTokenStore, PORTAL_SESSION_KEY, projectFromPayload, projectToPayload, SESSION_KEY } from "./oneid";
import type { Project } from "@/storage/db";

const base: Project = {
  schemaVersion: 1,
  id: "p1",
  ownerId: null,
  syncedClientUpdatedAt: null,
  title: "Titre",
  description: "d",
  notes: "n",
  items: [],
  archived: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  log: [{ at: "2026-01-01T00:00:00.000Z", action: "created" }],
};

describe("oneid — conversion projet ⇄ payload", () => {
  it("aller-retour complet sans champs de synchronisation dans le payload", () => {
    const payload = projectToPayload(base);
    expect(payload).not.toHaveProperty("ownerId");
    expect(payload).not.toHaveProperty("syncedClientUpdatedAt");
    const back = projectFromPayload(payload, "user-1");
    expect(back?.title).toBe("Titre");
    expect(back?.ownerId).toBe("user-1");
    expect(back?.syncedClientUpdatedAt).toBe("2026-01-02T00:00:00.000Z");
  });

  it("rejette un payload incomplet", () => {
    expect(projectFromPayload({ title: "x" }, "u")).toBeNull();
    expect(projectFromPayload({ id: "p" }, "u")).toBeNull();
  });
});

describe("oneid — localStorageTokenStore & repli portail Arkanos", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("retourne null si aucune session propre ni portail n'existe", () => {
    expect(localStorageTokenStore().get()).toBeNull();
  });

  it("lit la session du portail en lecture seule (expires_at en secondes → ms)", () => {
    const portalRaw = JSON.stringify({
      access_token: "portal-access",
      refresh_token: "portal-refresh",
      expires_at: 1_800_000_000,
      user: { id: "user-portal", email: "user@arkanos.org" },
    });
    localStorage.setItem(PORTAL_SESSION_KEY, portalRaw);

    const store = localStorageTokenStore();
    expect(store.get()).toEqual({
      accessToken: "portal-access",
      refreshToken: "portal-refresh",
      expiresAt: 1_800_000_000_000,
      userId: "user-portal",
      email: "user@arkanos.org",
    });

    // set(null) ou set(session) ne doit jamais modifier la clé du portail
    store.set({
      accessToken: "lab-access",
      refreshToken: "lab-refresh",
      expiresAt: 1_850_000_000_000,
      userId: "user-lab",
      email: "lab@arkanos.org",
    });
    expect(store.get()?.userId).toBe("user-lab");
    expect(localStorage.getItem(PORTAL_SESSION_KEY)).toBe(portalRaw);

    store.set(null);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem(PORTAL_SESSION_KEY)).toBe(portalRaw);
  });

  it("ignore une session portail corrompue ou incomplète", () => {
    localStorage.setItem(PORTAL_SESSION_KEY, "{not-json");
    expect(localStorageTokenStore().get()).toBeNull();

    localStorage.setItem(PORTAL_SESSION_KEY, JSON.stringify({ access_token: "a" }));
    expect(localStorageTokenStore().get()).toBeNull();
  });
});
