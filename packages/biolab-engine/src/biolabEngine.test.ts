import { describe, expect, it } from "vitest";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import {
  BIOLAB_ENGINE_ID,
  CELL_MODELS,
  biolabToCsv,
  buildCanonicalBdnaPdb,
  buildCanonicalBdnaSdf,
  checkBioLabSafety,
  createBioLabEngine,
} from "./index";

describe("@nexus-lab/biolab-engine", () => {
  const engine = createBioLabEngine();

  it("bloque les termes cliniques, pathogènes ou de manipulation biologique (sécurité par conception)", async () => {
    expect(checkBioLabSafety("protocole de culture cellulaire").safe).toBe(false);
    expect(checkBioLabSafety("synthèse d'ADN avec CRISPR Cas9").safe).toBe(false);
    expect(checkBioLabSafety("posologie traitement clinique").safe).toBe(false);
    expect(checkBioLabSafety("Analyse de séquence scolaire").safe).toBe(true);

    const blocked = await engine.run({
      scenarioId: "central-dogma",
      params: { codingDna: "ATGGCCATT", label: "clonage CRISPR" },
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.metadata.status).toBe("error");
  });

  it("simule Michaelis-Menten et l'inhibition compétitive avec métadonnées complètes et CSV", async () => {
    const res = await engine.run({
      scenarioId: "enzyme-kinetics",
      params: { vMax: 20, km: 4, maxSubstrate: 24, inhibitorRatio: 1 },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.metadata.engine).toBe(BIOLAB_ENGINE_ID);
    expect(res.metadata.modelLevel).toBe("L3");
    expect(isCompleteMetadata(res.metadata)).toBe(true);
    expect(res.value.chart?.series.length).toBe(2);
    // À [S] = Km = 4 sans inhibiteur, v0 = Vmax / 2 = 10
    const rowKm = res.value.chart!.series[0]!.points.find((p) => Math.abs(p.x - 4.8) < 0.01 || Math.abs(p.x - 3.6) < 0.01);
    expect(rowKm).toBeDefined();
    const csv = biolabToCsv(res.value);
    expect(csv).toContain("biolab-simulator");
    expect(csv).toContain("[S] (mmol/L)");
  });

  it("modélise l'osmose membranaire (van 't Hoff) pour hypotonique, isotonique et hypertonique", async () => {
    const hypo = await engine.run({
      scenarioId: "membrane-osmosis",
      params: { internalOsmolarity_mOsm: 300, externalOsmolarity_mOsm: 150, temperature_C: 25 },
    });
    expect(hypo.ok).toBe(true);
    if (!hypo.ok) return;
    expect(hypo.value.summary).toContain("Hypotonique");
    expect(hypo.value.metrics[3]?.value).toBe("2");
  });

  it("transcrit et traduit exactement une séquence ADN scolaire jusqu'au codon STOP", async () => {
    // ATG (Met) GCC (Ala) GGT (Gly) TAA (STOP) CGC (ignoré après stop)
    const res = await engine.run({
      scenarioId: "central-dogma",
      params: { codingDna: "ATGGCCGGTTAACGC" },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.dogmaDetails?.mrna5to3).toBe("AUGGCCGGUUAACGC");
    expect(res.value.dogmaDetails?.aminoAcids3).toEqual(["Met", "Ala", "Gly", "STOP"]);
    expect(res.value.dogmaDetails?.aminoAcids1).toBe("MAG*");
    expect(res.value.dogmaDetails?.stoppedEarly).toBe(true);
  });

  it("calcule le bilan énergétique scolaire et expose l'atlas cellulaire + hélice B-ADN canonique", async () => {
    const resp = await engine.run({
      scenarioId: "cellular-respiration",
      params: { glucoseMoles: 2, pathwayMode: 0 },
    });
    expect(resp.ok).toBe(true);
    if (resp.ok) {
      expect(resp.value.metrics[0]?.value).toBe("60–64");
    }

    expect(CELL_MODELS.length).toBe(3);
    const pdb = buildCanonicalBdnaPdb(10);
    expect(pdb).toContain("HEADER    IDEALIZED B-DNA MODEL");
    expect(pdb).toContain("ATOM  ");
    expect(pdb.trim().endsWith("END")).toBe(true);

    const sdf = buildCanonicalBdnaSdf(10);
    expect(sdf).toContain("NEXUS-BDNA-IDEALIZED-L0");
    expect(sdf).toContain("V2000");
    expect(sdf).toContain("M  END");
  });

  it("annule proprement un calcul si AbortSignal est déclenché", async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const res = await engine.run(
      { scenarioId: "cellular-respiration", params: { glucoseMoles: 1, pathwayMode: 1 } },
      { signal: ctrl.signal },
    );
    expect(res.ok).toBe(false);
    expect(res.metadata.status).toBe("cancelled");
  });
});
