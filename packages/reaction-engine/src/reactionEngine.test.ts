import { describe, expect, it } from "vitest";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import {
  balanceChemicalEquation,
  CURATED_REACTIONS,
  equationBalancerEngine,
  parseChemicalEquation,
  runVirtualExperiment,
  VIRTUAL_EXPERIMENTS,
  virtualLabEngine,
  virtualLabToCsv,
} from "./index";

describe("@nexus-lab/reaction-engine — Equation Balancer (BigInt)", () => {
  it("équilibre les réactions simples, de combustion et la photosynthèse", () => {
    const h2o = balanceChemicalEquation("H2 + O2 -> H2O");
    expect(h2o.ok).toBe(true);
    if (h2o.ok) {
      expect(h2o.value.balancedEquation).toBe("2 H2 + O2 -> 2 H2O");
      expect(h2o.value.classification).toBe("curated_reference");
      expect(h2o.value.conservation.every((c) => c.conserved)).toBe(true);
    }

    const photo = balanceChemicalEquation("CO2 + H2O -> C6H12O6 + O2");
    expect(photo.ok).toBe(true);
    if (photo.ok) {
      expect(photo.value.balancedEquation).toBe("6 CO2 + 6 H2O -> C6H12O6 + 6 O2");
      expect(photo.value.reactantMassTotalPerMolReaction).toBeCloseTo(photo.value.productMassTotalPerMolReaction!, 2);
    }

    const ethanol = balanceChemicalEquation("C2H6O + O2 -> CO2 + H2O");
    expect(ethanol.ok).toBe(true);
    if (ethanol.ok) {
      expect(ethanol.value.balancedEquation).toBe("C2H6O + 3 O2 -> 2 CO2 + 3 H2O");
    }
  });

  it("équilibre une équation redox ionique complexe avec conservation exacte des charges", () => {
    const redox = balanceChemicalEquation("MnO4^- + Fe^2+ + H+ -> Mn^2+ + Fe^3+ + H2O");
    expect(redox.ok).toBe(true);
    if (redox.ok) {
      expect(redox.value.balancedEquation).toBe("MnO4^- + 5 Fe^2+ + 8 H+ -> Mn^2+ + 5 Fe^3+ + 4 H2O");
      const chargeRow = redox.value.conservation.find((c) => c.kind === "charge");
      expect(chargeRow).toEqual({
        target: "Charge totale (q)",
        kind: "charge",
        reactantsTotal: 17,
        productsTotal: 17,
        conserved: true,
      });
      expect(redox.value.thermodynamicPlausibilityEvaluated).toBe(false);
    }
  });

  it("équilibre toutes les réactions prédéfinies du catalogue", () => {
    for (const rxn of CURATED_REACTIONS) {
      const res = balanceChemicalEquation(rxn.unbalancedEquation);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.balancedEquation).toBe(rxn.balancedEquation);
        expect(res.value.conservation.every((c) => c.conserved)).toBe(true);
      }
    }
  });

  it("signale honnêtement les équations impossibles, sous-déterminées ou avec espèce du mauvais côté", () => {
    const missingEl = parseChemicalEquation("H2 + O2 -> H2O + N2");
    expect(missingEl.ok).toBe(false);

    const wrongSide = balanceChemicalEquation("H2O + O2 -> H2");
    expect(wrongSide.ok).toBe(false);

    const underdetermined = balanceChemicalEquation("C + CO + O2 -> CO2 + C2O3");
    expect(underdetermined.ok).toBe(false);
  });

  it("bloque les requêtes dangereuses, explosives ou opératoires par conception", async () => {
    const blocked1 = await equationBalancerEngine.run({ equation: "synthèse de KCN + HCl -> HCN + KCl" });
    expect(blocked1.ok).toBe(false);

    const blocked2 = await equationBalancerEngine.run({ equation: "protocole purifier TNT -> CO + N2 + H2O" });
    expect(blocked2.ok).toBe(false);
  });

  it("retourne un EngineResult conforme avec métadonnées complètes et annulation AbortSignal", async () => {
    const ac = new AbortController();
    ac.abort();
    const cancelled = await equationBalancerEngine.run({ equation: "H2 + O2 -> H2O" }, { signal: ac.signal });
    expect(cancelled.ok).toBe(false);
    expect(cancelled.metadata.status).toBe("cancelled");

    const okRes = await equationBalancerEngine.run({ equation: "Fe + O2 -> Fe2O3" });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.value.balancedEquation).toBe("4 Fe + 3 O2 -> 2 Fe2O3");
      expect(isCompleteMetadata(okRes.metadata)).toBe(true);
      expect(okRes.metadata.engine).toBe("equation-balancer");
      expect(okRes.metadata.modelLevel).toBe("L1");
      expect(okRes.metadata.warnings.length).toBeGreaterThan(0);
    }
  });
});

describe("@nexus-lab/reaction-engine — Virtual Lab", () => {
  it("exécute de façon déterministe et reproductible les 5 expériences pédagogiques", async () => {
    expect(VIRTUAL_EXPERIMENTS).toHaveLength(5);

    const density = runVirtualExperiment({
      experimentId: "density-identification",
      params: { liquid: "ethanol", volumeMl: 100 },
    });
    expect(density.metrics[1]?.value).toBe("78.90");

    const dilution = runVirtualExperiment({
      experimentId: "aqueous-dilution",
      params: { c1: 1.0, v1Ml: 25, v2Ml: 250 },
    });
    expect(dilution.metrics[0]?.value).toBe(0.1);
    expect(dilution.metrics[1]?.value).toBe("10×");

    const ph = runVirtualExperiment({
      experimentId: "ph-pedagogical",
      params: { mode: "acid", exponent: 3 },
    });
    expect(ph.metrics[0]?.value).toBe("3.00");

    const phase = runVirtualExperiment({
      experimentId: "phase-change-water",
      params: { massG: 100, tStartC: -5, heatKj: 15 },
    });
    expect(phase.metrics[0]?.value).toBe(0);

    const closed = runVirtualExperiment({
      experimentId: "mass-conservation",
      params: { reactantMassG: 150, closedSystem: true },
    });
    expect(closed.metrics[3]?.value).toBe("0.00");

    const open = runVirtualExperiment({
      experimentId: "mass-conservation",
      params: { reactantMassG: 150, closedSystem: false },
    });
    expect(Number(open.metrics[3]?.value)).toBeLessThan(0);

    const csv = virtualLabToCsv(density);
    expect(csv).toContain("Volume (mL)");
    expect(csv).toContain("78.9");

    const res = await virtualLabEngine.run({
      experimentId: "aqueous-dilution",
      params: { c1: 0.5, v1Ml: 20, v2Ml: 100 },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(isCompleteMetadata(res.metadata)).toBe(true);
      expect(res.metadata.engine).toBe("virtual-lab");
      expect(res.metadata.modelLevel).toBe("L3");
    }
  });
});
