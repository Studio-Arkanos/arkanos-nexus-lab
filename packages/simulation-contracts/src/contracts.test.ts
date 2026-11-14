import { describe, expect, it } from "vitest";
import {
  EngineRegistry,
  finishMetadata,
  isCompleteMetadata,
  plannedEngine,
  sha256Hex,
  stableStringify,
  startMetadata,
  type ScientificEngine,
} from "./index";

const engineSpec = { id: "test-engine", version: "1.2.3", modelLevel: "L1" as const };

describe("hachage d'entrée", () => {
  it("stableStringify ignore l'ordre des clés", () => {
    expect(stableStringify({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(stableStringify({ a: [1, { c: 3, d: 2 }], b: 1 }));
  });
  it("sha256Hex calcule un condensat connu (vecteur NIST « abc »)", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("métadonnées obligatoires", () => {
  it("startMetadata + finishMetadata produisent un objet complet", async () => {
    const meta = await startMetadata({ engine: engineSpec, method: "m", input: { x: 1 }, units: { value: "g/mol" } });
    expect(isCompleteMetadata(meta)).toBe(true);
    expect(meta.status).toBe("running");
    const done = finishMetadata(meta, "completed", 1000, 1042);
    expect(done.status).toBe("completed");
    expect(done.durationMs).toBe(42);
    expect(done.inputHash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("isCompleteMetadata rejette un objet incomplet", () => {
    expect(isCompleteMetadata({ engine: "x" })).toBe(false);
  });
});

describe("registre de moteurs", () => {
  const fake: ScientificEngine<{ n: number }, number> = {
    id: "double",
    version: "0.0.1",
    name: "Doubleur",
    modelLevel: "L1",
    capabilities: ["double"],
    async isAvailable() {
      return true;
    },
    validateInput(input) {
      const okInput = typeof input === "object" && input !== null && typeof (input as { n?: unknown }).n === "number";
      return { valid: okInput, issues: okInput ? [] : [{ code: "BAD_INPUT", message: "n requis", severity: "error" }] };
    },
    async run(input) {
      const started = Date.now();
      const meta = await startMetadata({ engine: this, method: "n×2", input });
      return { ok: true, value: input.n * 2, metadata: finishMetadata(meta, "completed", started) };
    },
  };

  it("enregistre, liste et interroge la disponibilité réelle", async () => {
    const reg = new EngineRegistry();
    reg.register(fake).register(plannedEngine({ id: "rdkit", version: "0.0.0", name: "RDKit.js", modelLevel: "L2", capabilities: ["smiles"], reason: "Non installé dans cette version." }), "prévu phase 2");
    expect(reg.list().map((e) => e.id)).toEqual(["double", "rdkit"]);
    const manifests = await reg.manifests();
    expect(manifests.find((m) => m.id === "double")?.available).toBe(true);
    expect(manifests.find((m) => m.id === "rdkit")?.available).toBe(false);
    expect(manifests.find((m) => m.id === "rdkit")?.note).toBe("prévu phase 2");
    expect(await reg.isAvailable("inconnu")).toBe(false);
  });

  it("refuse les doublons", () => {
    const reg = new EngineRegistry();
    reg.register(fake);
    expect(() => reg.register(fake)).toThrow();
  });

  it("un moteur prévu renvoie « non pris en charge » avec métadonnées complètes", async () => {
    const planned = plannedEngine({ id: "p", version: "0.0.0", name: "P", modelLevel: "L3", capabilities: [], reason: "indisponible" });
    const r = await planned.run({ any: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.unsupported).toBe(true);
      expect(r.metadata.status).toBe("unsupported");
      expect(isCompleteMetadata(r.metadata)).toBe(true);
    }
  });

  it("un moteur réel exécute et documente son calcul", async () => {
    const r = await fake.run({ n: 21 });
    expect(r.ok && r.value).toBe(42);
    if (r.ok) expect(r.metadata.engine).toBe("double");
  });
});
