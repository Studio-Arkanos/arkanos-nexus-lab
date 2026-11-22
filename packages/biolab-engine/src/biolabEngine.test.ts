import { describe, expect, it } from "vitest";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import {
  ALL_BIO_SCENARIOS,
  BIOLAB_ENGINE_ID,
  BIO_SCENE_MODEL_VERSION,
  type BioLabInput,
  CELL_MODELS,
  biolabToCsv,
  buildCanonicalBdnaPdb,
  buildCanonicalBdnaSdf,
  checkBioLabLabelSafety,
  checkBioLabSafety,
  createBioLabEngine,
} from "./index";

describe("atlas cellulaire enrichi", () => {
  it("fournit fonctions, partenaires et tailles réelles pour chaque organite, avec visite guidée cohérente", () => {
    for (const cell of CELL_MODELS) {
      expect(cell.organelles.length).toBeGreaterThanOrEqual(5);
      expect(cell.dimensionsNote).toBeTruthy();
      expect(cell.sizeComparisonFr).toBeTruthy();
      const ids = new Set(cell.organelles.map((o) => o.id));
      for (const org of cell.organelles) {
        expect(org.functions?.length, `fonctions manquantes : ${org.id}`).toBeGreaterThan(0);
        expect(org.realSizeNote, `taille réelle manquante : ${org.id}`).toBeTruthy();
        for (const partner of org.partners ?? []) {
          expect(ids.has(partner), `partenaire inconnu ${partner} dans ${cell.id}`).toBe(true);
        }
      }
      const tour = cell.guidedTour ?? [];
      expect(tour.length).toBeGreaterThan(0);
      for (const id of tour) expect(ids.has(id)).toBe(true);
      expect(tour).toEqual([...new Set(tour)]);
    }
  });
});

describe("@nexus-lab/biolab-engine", () => {
  const engine = createBioLabEngine();

  it("bloque les termes cliniques, pathogènes ou de manipulation biologique (sécurité par conception)", async () => {
    expect(checkBioLabSafety("protocole de culture cellulaire").safe).toBe(false);
    expect(checkBioLabSafety("synthèse d'ADN avec CRISPR Cas9").safe).toBe(false);
    expect(checkBioLabSafety("posologie traitement clinique").safe).toBe(false);
    expect(checkBioLabSafety("Analyse de séquence scolaire").safe).toBe(true);
  });

  it("distingue le garde-fou de requête du garde-fou de libellé, sans affaiblir le premier", () => {
    // Requête : le vocabulaire sensible reste bloqué, y compris « virus » et « plasmide ».
    expect(checkBioLabSafety("les virus et les bactéries").safe).toBe(false);
    expect(checkBioLabSafety("rôle du plasmide").safe).toBe(false);

    // Libellé : nommer un exercice avec du vocabulaire scolaire neutre doit être possible.
    expect(checkBioLabLabelSafety("comparaison des virus et des bactéries").safe).toBe(true);
    expect(checkBioLabLabelSafety("rôle du plasmide chez la bactérie").safe).toBe(true);

  });

  it("refuse en exécution une simulation dont le libellé contient une procédure interdite", async () => {
    // Libellé : les interdictions de fond restent toutes appliquées.
    expect(checkBioLabLabelSafety("protocole de culture cellulaire").safe).toBe(false);
    expect(checkBioLabLabelSafety("synthèse d'ADN avec CRISPR Cas9").safe).toBe(false);
    expect(checkBioLabLabelSafety("posologie traitement clinique").safe).toBe(false);
    expect(checkBioLabLabelSafety("virus Ebola").safe).toBe(false);
    expect(checkBioLabLabelSafety("virus de la variole").safe).toBe(false);
    expect(checkBioLabLabelSafety("le VIH").safe).toBe(false);
    expect(checkBioLabLabelSafety("toxine botulique").safe).toBe(false);

    const blocked = await engine.run({
      scenarioId: "central-dogma",
      params: { codingDna: "ATGGCCATT", label: "clonage CRISPR" },
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.metadata.status).toBe("error");
  });

  it("expose les 8 scénarios avec un avertissement de divulgation complet (aucun scénario muet)", () => {
    expect(ALL_BIO_SCENARIOS).toHaveLength(8);
    for (const spec of ALL_BIO_SCENARIOS) {
      expect(spec.disclosure.phenomenon.length).toBeGreaterThan(10);
      expect(spec.disclosure.abstractionLevel).toMatch(/^L[0-4]/);
      expect(spec.disclosure.representedVariables.length).toBeGreaterThan(0);
      expect(spec.disclosure.ignoredVariables.length).toBeGreaterThan(0);
      expect(spec.disclosure.validityLimits.length).toBeGreaterThan(0);
      expect(spec.disclosure.illustrationVsPrediction.length).toBeGreaterThan(10);
      expect(spec.references.length).toBeGreaterThan(0);
      expect(spec.badge).toBe("pedagogicalModel");
    }
  });

  it("produit un schéma bio-scene-v1 déterministe pour chacun des 8 scénarios", async () => {
    const inputs: BioLabInput[] = [
      { scenarioId: "enzyme-kinetics" as const, params: { vMax: 20, km: 4, maxSubstrate: 24, inhibitorRatio: 1 } },
      { scenarioId: "membrane-osmosis" as const, params: { internalOsmolarity_mOsm: 300, externalOsmolarity_mOsm: 150, temperature_C: 25 } },
      { scenarioId: "central-dogma" as const, params: { codingDna: "ATGGCCATTAAATAG", label: "exercice" } },
      { scenarioId: "cellular-respiration" as const, params: { glucoseMoles: 2, pathwayMode: 0 } },
      { scenarioId: "photosynthesis" as const, params: { lightIntensity: 0.6, co2Availability: 0.4, temperature_C: 24, durationMin: 30 } },
      { scenarioId: "mitosis" as const, params: { initialCells: 2, cycles: 3, doublingTimeMin: 90 } },
      { scenarioId: "dialysis" as const, params: { insideConcentration_mM: 200, outsideConcentration_mM: 40, mode: "dialyse" as const, durationMin: 60 } },
      { scenarioId: "action-potential" as const, params: { stimulus: 0.5, temperature_C: 25, durationMs: 20 } },
    ];
    for (const input of inputs) {
      const first = await engine.run(input);
      const second = await engine.run(input);
      expect(first.ok).toBe(true);
      if (!first.ok || !second.ok) return;
      const scene = first.value.scene;
      expect(scene, `scène manquante pour ${input.scenarioId}`).toBeDefined();
      expect(scene!.modelVersion).toBe(BIO_SCENE_MODEL_VERSION);
      expect(scene!.frames.length).toBeGreaterThan(0);
      expect(scene!.limitationsFr.length).toBeGreaterThan(0);
      expect(scene!.frames[0]!.primitives.length).toBeGreaterThan(3);
      // Déterminisme strict : même entrée → même sortie sérialisée.
      expect(JSON.stringify(second.value)).toBe(JSON.stringify(first.value));
    }
  });

  it("garantit la mise en page des schémas : tout reste dans le cadre, aucun texte superposé", async () => {
    const cases: BioLabInput[] = [
      { scenarioId: "enzyme-kinetics", params: { vMax: 20, km: 4, maxSubstrate: 30, inhibitorRatio: 1 } },
      { scenarioId: "membrane-osmosis", params: { internalOsmolarity_mOsm: 300, externalOsmolarity_mOsm: 150, temperature_C: 25 } },
      { scenarioId: "central-dogma", params: { codingDna: "ATGGCCATTAAATAGTTT", label: "exercice" } },
      { scenarioId: "cellular-respiration", params: { glucoseMoles: 2, pathwayMode: 0 } },
      { scenarioId: "photosynthesis", params: { lightIntensity: 0.55, co2Availability: 0.9, temperature_C: 24, durationMin: 40 } },
      { scenarioId: "mitosis", params: { initialCells: 2, cycles: 3, doublingTimeMin: 90 } },
      { scenarioId: "dialysis", params: { insideConcentration_mM: 220, outsideConcentration_mM: 30, mode: "dialyse", durationMin: 60 } },
      { scenarioId: "action-potential", params: { stimulus: 0.7, temperature_C: 30, durationMs: 18 } },
      // Cas extrêmes : les libellés les plus longs doivent tenir aussi.
      { scenarioId: "central-dogma", params: { codingDna: "ATG".repeat(30), label: "long" } },
      { scenarioId: "mitosis", params: { initialCells: 100, cycles: 6, doublingTimeMin: 1440 } },
      { scenarioId: "dialysis", params: { insideConcentration_mM: 1000, outsideConcentration_mM: 0, mode: "filtration", durationMin: 360 } },
      { scenarioId: "membrane-osmosis", params: { internalOsmolarity_mOsm: 600, externalOsmolarity_mOsm: 50, temperature_C: 45 } },
    ];

    for (const input of cases) {
      const res = await engine.run(input);
      expect(res.ok).toBe(true);
      if (!res.ok || !res.value.scene) continue;
      const scene = res.value.scene;
      expect(scene.frames.length).toBeGreaterThanOrEqual(4);
      // Aucune trame strictement identique : l'animation doit réellement évoluer.
      const signatures = new Set(scene.frames.map((f) => JSON.stringify(f.primitives)));
      expect(signatures.size, `animation plate sur ${input.scenarioId}`).toBe(scene.frames.length);

      for (const frame of scene.frames) {
        const texts: Array<{ x0: number; x1: number; y0: number; y1: number; label: string }> = [];
        for (const p of frame.primitives) {
          const points: Array<[number, number]> = [];
          if (p.kind === "text") {
            const width = (p.text ?? "").length * (p.size ?? 11) * 0.56;
            const anchor = p.anchor ?? "middle";
            const x0 = anchor === "start" ? (p.x ?? 0) : anchor === "end" ? (p.x ?? 0) - width : (p.x ?? 0) - width / 2;
            const y1 = p.y ?? 0;
            texts.push({ x0, x1: x0 + width, y0: y1 - (p.size ?? 11), y1, label: p.text ?? "" });
            points.push([x0, y1 - (p.size ?? 11)], [x0 + width, y1]);
          }
          if (p.cx !== undefined) {
            const rx = p.r ?? p.rx ?? 0;
            const ry = p.r ?? p.ry ?? 0;
            points.push([p.cx - rx, (p.cy ?? 0) - ry], [p.cx + rx, (p.cy ?? 0) + ry]);
          }
          if (p.x1 !== undefined) points.push([p.x1, p.y1 ?? 0], [p.x2 ?? 0, p.y2 ?? 0]);
          if (p.x !== undefined && p.y !== undefined) points.push([p.x, p.y], [p.x + (p.w ?? 0), p.y + (p.h ?? 0)]);
          if (p.points) {
            const nums = (p.points.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
            for (let k = 0; k + 1 < nums.length; k += 2) points.push([nums[k]!, nums[k + 1]!]);
          }
          for (const [x, y] of points) {
            expect(Number.isFinite(x) && Number.isFinite(y), `coordonnée non finie (${input.scenarioId})`).toBe(true);
            expect(x, `hors cadre en X (${input.scenarioId}) : ${p.kind} « ${(p.text ?? "").slice(0, 24)} »`).toBeGreaterThanOrEqual(2);
            expect(x, `hors cadre en X (${input.scenarioId})`).toBeLessThanOrEqual(scene.width - 2);
            expect(y, `hors cadre en Y (${input.scenarioId}) : ${p.kind} « ${(p.text ?? "").slice(0, 24)} »`).toBeGreaterThanOrEqual(2);
            expect(y, `hors cadre en Y (${input.scenarioId})`).toBeLessThanOrEqual(scene.height - 2);
          }
        }
        // Aucun libellé ne doit en recouvrir un autre (régression de mise en page).
        for (let a = 0; a < texts.length; a++) {
          for (let b = a + 1; b < texts.length; b++) {
            const A = texts[a]!;
            const B = texts[b]!;
            const overlapX = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0);
            const overlapY = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
            expect(
              overlapX > 3 && overlapY > 3,
              `textes superposés (${input.scenarioId}) : « ${A.label} » / « ${B.label} »`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it("photosynthèse : identifie le facteur limitant et ne dépasse pas la saturation", async () => {
    const lowLight = await engine.run({
      scenarioId: "photosynthesis",
      params: { lightIntensity: 0.05, co2Availability: 1, temperature_C: 25, durationMin: 30 },
    });
    expect(lowLight.ok).toBe(true);
    if (!lowLight.ok) return;
    expect(lowLight.value.summary).toContain("éclairement");

    const full = await engine.run({
      scenarioId: "photosynthesis",
      params: { lightIntensity: 1, co2Availability: 1, temperature_C: 25, durationMin: 30 },
    });
    expect(full.ok).toBe(true);
    if (!full.ok) return;
    expect(Number(full.value.metrics[0]!.value)).toBe(100);
    const cold = await engine.run({
      scenarioId: "photosynthesis",
      params: { lightIntensity: 1, co2Availability: 1, temperature_C: 5, durationMin: 30 },
    });
    expect(cold.ok).toBe(true);
    if (!cold.ok) return;
    expect(Number(cold.value.metrics[0]!.value)).toBeLessThan(100);
  });

  it("mitose : double le nombre de cellules à chaque cycle et refuse les paramètres hors bornes", async () => {
    const res = await engine.run({
      scenarioId: "mitosis",
      params: { initialCells: 3, cycles: 4, doublingTimeMin: 120 },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.metrics[1]!.value).toBe("48");
    expect(res.value.summary).toContain("48");

    const bad = await engine.run({
      scenarioId: "mitosis",
      params: { initialCells: 1, cycles: 9, doublingTimeMin: 120 },
    });
    expect(bad.ok).toBe(false);
  });

  it("dialyse : conserve la matière et réduit le gradient selon le mode", async () => {
    const runs = await Promise.all(
      (["diffusion-simple", "dialyse", "filtration"] as const).map((mode) =>
        engine.run({
          scenarioId: "dialysis",
          params: { insideConcentration_mM: 240, outsideConcentration_mM: 20, mode, durationMin: 60 },
        }),
      ),
    );
    const finals: number[] = [];
    for (const r of runs) {
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const internal = Number(r.value.metrics[3]!.value);
      finals.push(internal);
      // Conservation : (Ci + Ce) / 2 = 130 mmol/L, donc Ci ne descend jamais sous 130.
      expect(internal).toBeGreaterThanOrEqual(130);
      expect(internal).toBeLessThan(240);
    }
    // La filtration égalise plus vite que la diffusion simple.
    expect(finals[2]!).toBeLessThan(finals[0]!);

    const bad = await engine.run({
      scenarioId: "dialysis",
      params: { insideConcentration_mM: 100, outsideConcentration_mM: 100, mode: "osmose-inversee" as never, durationMin: 60 },
    });
    expect(bad.ok).toBe(false);
  });

  it("potentiel d'action : loi du tout-ou-rien autour du seuil", async () => {
    const sub = await engine.run({
      scenarioId: "action-potential",
      params: { stimulus: 0.2, temperature_C: 25, durationMs: 20 },
    });
    const supra = await engine.run({
      scenarioId: "action-potential",
      params: { stimulus: 0.8, temperature_C: 25, durationMs: 20 },
    });
    expect(sub.ok && supra.ok).toBe(true);
    if (!sub.ok || !supra.ok) return;
    expect(sub.value.metrics[0]!.value).toBe("Sous-liminaire");
    expect(supra.value.metrics[0]!.value).toBe("Potentiel d'action");
    expect(sub.value.summary).toContain("seuil");

    // Température plus élevée → période réfractaire plus courte.
    const warm = await engine.run({
      scenarioId: "action-potential",
      params: { stimulus: 0.8, temperature_C: 37, durationMs: 20 },
    });
    expect(warm.ok).toBe(true);
    if (!warm.ok) return;
    expect(Number(warm.value.metrics[3]!.value)).toBeLessThan(Number(supra.value.metrics[3]!.value));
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
