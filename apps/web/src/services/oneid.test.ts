import { describe, expect, it } from "vitest";
import { projectFromPayload, projectToPayload } from "./oneid";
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
