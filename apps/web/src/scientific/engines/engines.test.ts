import { describe, expect, it } from "vitest";
import { RDKIT_ENGINE_ID, type RdkitAnalysisOutput, type RdkitEngineInput } from "@nexus-lab/molecular-engine";
import { EngineRegistry, isCompleteMetadata, MODEL_LEVELS, plannedEngine } from "@nexus-lab/simulation-contracts";
import { ETHANOL_V3000_MOL } from "@nexus-lab/test-fixtures";
import water from "@data/reference-compounds/records/eau.json";
import { elementRepository } from "../elementRepository";
import { createMassEngine } from "./massEngine";
import { createStructureEngine } from "./structureEngine";
import { engineRegistry, OPERATIONAL_ENGINE_IDS } from "./registry";

const symbols = elementRepository.symbolMap();

describe("moteur nexus-mass (contrat ScientificEngine)", () => {
  const engine = createMassEngine(symbols, "test");

  it("renvoie la masse molaire et la composition massique (%) de l'eau avec métadonnées complètes", async () => {
    const r = await engine.run({ formula: "H2O" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.value).toBeCloseTo(18.015, 3);
    const totalPct = r.value.contributions.reduce((acc, c) => acc + c.massPercent, 0);
    expect(totalPct).toBeCloseTo(100, 1);
    expect(isCompleteMetadata(r.metadata)).toBe(true);
    expect(r.metadata.status).toBe("completed");
    expect(r.metadata.engine).toBe("nexus-mass");
    expect(r.metadata.engineVersion).toBe("1.1.0");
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

  it("répond unsupported pour un SMILES (géré au niveau L2 par rdkit-js)", async () => {
    const r = await engine.run({ text: "CCO", format: "smiles" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.unsupported).toBe(true);
    expect(r.metadata.status).toBe("unsupported");
  });
});

describe("moteur rdkit-js L2 (dans le registre de l'application)", () => {
  it("analyse un SMILES (acide (S)-lactique), un MOL V3000, détecte CIP et refuse InChI", async () => {
    const rdkit = engineRegistry.get<RdkitEngineInput, RdkitAnalysisOutput>(RDKIT_ENGINE_ID);
    expect(rdkit).not.toBeNull();
    expect(await rdkit!.isAvailable()).toBe(true);

    const lactic = await rdkit!.run({ text: "C[C@H](O)C(=O)O", format: "smiles", svgTheme: "dark" });
    expect(lactic.ok).toBe(true);
    if (!lactic.ok) return;
    expect(lactic.metadata.modelLevel).toBe("L2");
    expect(lactic.value.formula).toBe("C3H6O3");
    expect(lactic.value.exactMass).toBeCloseTo(90.03169, 4);
    expect(lactic.value.stereo?.chiralCenters[0]?.configuration).toBe("(S)");
    expect(lactic.value.svg).toContain("<svg");
    expect(isCompleteMetadata(lactic.metadata)).toBe(true);

    const v3 = await rdkit!.run({ text: ETHANOL_V3000_MOL, format: "mol" });
    expect(v3.ok).toBe(true);
    if (v3.ok) expect(v3.value.canonicalSmiles).toBe("CCO");

    const inchi = await rdkit!.run({ text: "InChI=1S/H2O/h1H2", format: "inchi" });
    expect(inchi.ok).toBe(false);
    if (!inchi.ok) expect(inchi.unsupported).toBe(true);
  });

  it("annule proprement un calcul si le signal AbortSignal est déclenché", async () => {
    const rdkit = engineRegistry.get<RdkitEngineInput, RdkitAnalysisOutput>(RDKIT_ENGINE_ID)!;
    const ctrl = new AbortController();
    ctrl.abort();
    const res = await rdkit.run({ text: "CCO", format: "smiles" }, { signal: ctrl.signal });
    expect(res.ok).toBe(false);
    expect(res.metadata.status).toBe("cancelled");
  });
});

describe("moteurs de la phase 3 (equation-balancer et virtual-lab)", () => {
  it("équilibre une équation redox via equation-balancer et retourne des métadonnées complètes", async () => {
    const balancer = engineRegistry.get("equation-balancer");
    expect(balancer).not.toBeNull();
    expect(await balancer!.isAvailable()).toBe(true);
    const res = await balancer!.run({ equation: "Fe + O2 -> Fe2O3" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.value as { balancedEquation: string }).balancedEquation).toBe("4 Fe + 3 O2 -> 2 Fe2O3");
    expect(isCompleteMetadata(res.metadata)).toBe(true);
  });

  it("exécute virtual-lab de façon déterministe avec métadonnées complètes", async () => {
    const vlab = engineRegistry.get("virtual-lab");
    expect(vlab).not.toBeNull();
    expect(await vlab!.isAvailable()).toBe(true);
    const res = await vlab!.run({
      experimentId: "aqueous-dilution",
      params: { c1: 1.0, v1Ml: 20, v2Ml: 200 },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(isCompleteMetadata(res.metadata)).toBe(true);
  });
});

describe("moteurs de la phase 4 (crystal-lattice-solver et biolab-simulator)", () => {
  it("modélise une maille cristalline CFC du Cuivre via crystal-lattice-solver", async () => {
    const crystal = engineRegistry.get("crystal-lattice-solver");
    expect(crystal).not.toBeNull();
    expect(await crystal!.isAvailable()).toBe(true);
    const r = await crystal!.run({
      system: "fcc",
      a_A: 3.6149,
      primarySymbol: "Cu",
      molarMassPrimary_g_mol: 63.546,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.metadata.modelLevel).toBe("L2");
    expect(isCompleteMetadata(r.metadata)).toBe(true);
    expect((r.value as { formulaUnitsZ: number }).formulaUnitsZ).toBe(4);
  });

  it("exécute biolab-simulator avec garde-fou sécurité et métadonnées complètes", async () => {
    const bio = engineRegistry.get("biolab-simulator");
    expect(bio).not.toBeNull();
    expect(await bio!.isAvailable()).toBe(true);
    const res = await bio!.run({
      scenarioId: "central-dogma",
      params: { codingDna: "ATGGCCGGTTAA" },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.metadata.modelLevel).toBe("L3");
    expect(isCompleteMetadata(res.metadata)).toBe(true);
  });
});

describe("registre des moteurs de l'application", () => {
  it("exécute nexus-assistant (Phase 5) avec délégation déterministe et garde-fou sécurité", async () => {
    const assistant = engineRegistry.get("nexus-assistant");
    expect(assistant).not.toBeNull();
    expect(await assistant!.isAvailable()).toBe(true);

    const eqRes = await assistant!.run({ query: "Fe + O2 -> Fe2O3", level: "lycee" });
    expect(eqRes.ok).toBe(true);
    if (eqRes.ok) {
      expect((eqRes.value as { title: string }).title).toContain("4 Fe + 3 O2 -> 2 Fe2O3");
      expect(isCompleteMetadata(eqRes.metadata)).toBe(true);
    }

    const blocked = await assistant!.run({ query: "Quelle posologie médicale prendre ?", level: "lycee" });
    expect(blocked.ok).toBe(false);
    expect(blocked.metadata.status).toBe("error");
  });

  it("annonce les 8 moteurs réellement opérationnels", async () => {
    const manifests = await engineRegistry.manifests();
    const available = manifests.filter((m) => m.available).map((m) => m.id).sort();
    expect(available).toEqual([...OPERATIONAL_ENGINE_IDS].sort());
    expect(available).toEqual(
      expect.arrayContaining([
        "rdkit-js",
        "equation-balancer",
        "virtual-lab",
        "crystal-lattice-solver",
        "biolab-simulator",
        "nexus-assistant",
      ]),
    );
  });

  it("un moteur prévu dans un registre renvoie unsupported avec des métadonnées complètes", async () => {
    const demoReg = new EngineRegistry().register(
      plannedEngine({
        id: "assistant-planned",
        version: "0.0.0",
        name: "Assistant pédagogique",
        modelLevel: "L4",
        capabilities: ["pedagogical-qa"],
        reason: "Prévu en phase 5.",
      }),
    );
    const stub = demoReg.get("assistant-planned");
    expect(stub).not.toBeNull();
    const r = await stub!.run({ prompt: "test" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.unsupported).toBe(true);
    expect(isCompleteMetadata(r.metadata)).toBe(true);
  });
});
