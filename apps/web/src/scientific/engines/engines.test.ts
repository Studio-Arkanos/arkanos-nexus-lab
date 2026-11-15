import { describe, expect, it } from "vitest";
import { isCompleteMetadata, MODEL_LEVELS } from "@nexus-lab/simulation-contracts";
import water from "@data/reference-compounds/records/eau.json";
import { elementRepository } from "../elementRepository";
import { createMassEngine } from "./massEngine";
import { createStructureEngine } from "./structureEngine";
import { engineRegistry, OPERATIONAL_ENGINE_IDS } from "./registry";

const symbols = elementRepository.symbolMap();

describe("moteur nexus-mass (contrat ScientificEngine)", () => {
  const engine = createMassEngine(symbols, "test");

  it("renvoie la masse molaire de l'eau avec des métadonnées complètes", async () => {
    const r = await engine.run({ formula: "H2O" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Valeur de référence : 2 × 1.008 + 15.999 = 18.015 g/mol (masses PubChem, arrondi 3 décimales)
    expect(r.value.value).toBeCloseTo(18.015, 3);
    expect(isCompleteMetadata(r.metadata)).toBe(true);
    expect(r.metadata.status).toBe("completed");
    expect(r.metadata.engine).toBe("nexus-mass");
    expect(r.metadata.modelLevel).toBe("L1");
    expect(MODEL_LEVELS.map((l) => l.level)).toContain(r.metadata.modelLevel);
    expect(r.metadata.units.value).toBe("g/mol");
    expect(r.metadata.assumptions.length).toBeGreaterThan(0);
    expect(r.metadata.limitations.length).toBeGreaterThan(0);
    expect(r.metadata.inputHash).toMatch(/^[0-9a-f]{64}$|^sha256-unavailable$/);
  });

  it("produit la même empreinte d'entrée pour la même formule (espaces ignorés)", async () => {
    const a = await engine.run({ formula: "NaCl" });
    const b = await engine.run({ formula: "  NaCl " });
    expect(a.metadata.inputHash).toBe(b.metadata.inputHash);
    expect(a.metadata.calculationId).not.toBe(b.metadata.calculationId);
  });

  it("refuse une formule invalide avec le statut error (jamais de valeur inventée)", async () => {
    const r = await engine.run({ formula: "Xx2" });
    expect(r.ok).toBe(false);
    expect(r.metadata.status === "error" || r.metadata.status === "unsupported").toBe(true);
    expect(isCompleteMetadata(r.metadata)).toBe(true);
  });

  it("répond unsupported (pas d'approximation) si la masse atomique manque dans le jeu de données", async () => {
    const h = symbols.get("H")!;
    const partial = new Map(symbols);
    partial.set("H", { ...h, atomicWeight: null });
    const r = await createMassEngine(partial, "test").run({ formula: "H2O" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.unsupported).toBe(true);
    expect(r.metadata.status).toBe("unsupported");
  });

  it("signale les éléments sans masse atomique standard IUPAC (valeur isotopique PubChem)", async () => {
    const r = await engine.run({ formula: "Og" });
    expect(r.ok).toBe(true);
    expect(r.metadata.warnings.some((w) => /IUPAC/.test(w) && /Og/.test(w))).toBe(true);
    const u = await engine.run({ formula: "UO2" });
    expect(u.ok).toBe(true);
    expect(u.metadata.warnings.some((w) => /IUPAC/.test(w))).toBe(false);
  });

  it("validateInput signale les entrées vides ou mal typées", () => {
    expect(engine.validateInput({ formula: "" }).valid).toBe(false);
    expect(engine.validateInput({}).valid).toBe(false);
    expect(engine.validateInput({ formula: "CO2" }).valid).toBe(true);
  });

  it("ajoute un avertissement lorsqu'une charge est ignorée", async () => {
    const r = await engine.run({ formula: "SO4^2-" });
    expect(r.ok).toBe(true);
    expect(r.metadata.warnings.some((w) => /charge/i.test(w))).toBe(true);
  });
});

describe("moteur nexus-structure-check", () => {
  const engine = createStructureEngine(symbols);

  it("valide le SDF 2D de l'eau et déclare ses limites", async () => {
    const r = await engine.run({ text: water.structures.sdf2d, format: "sdf" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.atomCount).toBe(3);
    expect(r.metadata.limitations.some((l) => /valence/i.test(l))).toBe(true);
    expect(isCompleteMetadata(r.metadata)).toBe(true);
  });

  it("répond unsupported pour un SMILES (format non pris en charge)", async () => {
    const r = await engine.run({ text: "CCO", format: "smiles" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.unsupported).toBe(true);
    expect(r.metadata.status).toBe("unsupported");
  });
});

describe("registre des moteurs de l'application", () => {
  it("n'annonce disponibles que les moteurs réellement exécutables", async () => {
    const manifests = await engineRegistry.manifests();
    const available = manifests.filter((m) => m.available).map((m) => m.id).sort();
    expect(available).toEqual([...OPERATIONAL_ENGINE_IDS].sort());
    const planned = manifests.filter((m) => !m.available);
    expect(planned.map((m) => m.id)).toEqual(expect.arrayContaining(["rdkit-js", "equation-balancer"]));
  });

  it("un moteur prévu renvoie unsupported avec des métadonnées complètes", async () => {
    const rdkit = engineRegistry.get("rdkit-js");
    expect(rdkit).not.toBeNull();
    const r = await rdkit!.run({ smiles: "CCO" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.unsupported).toBe(true);
    expect(isCompleteMetadata(r.metadata)).toBe(true);
  });
});
