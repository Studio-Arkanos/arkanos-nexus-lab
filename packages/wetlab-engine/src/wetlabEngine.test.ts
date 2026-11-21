import { describe, expect, it } from "vitest";
import { isCompleteMetadata } from "@nexus-lab/simulation-contracts";
import {
  ANIMATION_DURATION_S,
  ESTERIFICATION_K,
  INDICATORS,
  LAB_EXPERIMENTS,
  LAB_TOOLS,
  MOLECULE_FAMILIES,
  MODEL_ORGANISMS,
  SPECIES,
  VESSELS,
  WETLAB_ENGINE_ID,
  buildAnimation,
  buildMolecule,
  buildSchematicSteps,
  buildTitrationCurve,
  computePh,
  createWetLabEngine,
  detectEquivalence,
  detectFamilies,
  dissociatedFraction,
  estimateOsmolarity,
  hillFormula,
  indicatorColor,
  labToCsv,
  organismResponse,
  runReactions,
  stepsToContents,
  type WetLabEngineInput,
} from "./index";

/** Masses atomiques (g/mol) utilisées par les tests : valeurs conventionnelles IUPAC. */
const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  Na: 22.99,
  Cl: 35.45,
  Ca: 40.078,
  Cu: 63.546,
  Fe: 55.845,
  S: 32.06,
};

const KNOWN_SYMBOLS = Object.keys(ATOMIC_WEIGHTS);

const engine = createWetLabEngine({
  atomicWeights: ATOMIC_WEIGHTS,
  knownSymbols: KNOWN_SYMBOLS,
  datasetLabel: "jeu de test",
});

function input(overrides: Partial<WetLabEngineInput["experiment"]> = {}, extra: Partial<WetLabEngineInput> = {}): WetLabEngineInput {
  return {
    experiment: {
      vesselId: "becher",
      steps: [
        { kind: "add", speciesId: "eau", volumeMl: 50 },
        { kind: "add", speciesId: "acide-acetique", volumeMl: 20, concentrationMPerL: 0.1 },
      ],
      tools: ["phmetre", "conductimetre", "thermometre"],
      targetTemperatureC: 25,
      ...overrides,
    },
    ...extra,
  };
}

describe("@nexus-lab/wetlab-engine — équilibre acido-basique", () => {
  it("retrouve les pH de référence : eau pure, acide fort 0,1 mol/L, base forte 0,1 mol/L", () => {
    const water = computePh({ volumeL: 0.05, acidsMol: [], basesMol: [], spectatorCationsMol: 0, spectatorAnionsMol: 0 });
    expect(water.ph).toBeCloseTo(7, 1);

    // HCl 0,1 mol/L : pH = −log10(0,1) = 1,00
    const strong = computePh({
      volumeL: 1,
      acidsMol: [{ id: "chlorure-d-hydrogene", mol: 0.1, pka: -6 }],
      basesMol: [],
      spectatorCationsMol: 0,
      spectatorAnionsMol: 0.1,
    });
    expect(strong.ph).toBeCloseTo(1, 2); // HCl 0,1 mol/L → 1,00 exactement (avant 0.11.1 : 0,70 par double comptage)

    // NaOH 0,1 mol/L : pOH = 1 → pH = 13
    const base = computePh({
      volumeL: 1,
      acidsMol: [],
      basesMol: [{ id: "hydroxyde-de-sodium", mol: 0.1, pka: 14 }],
      spectatorCationsMol: 0.1,
      spectatorAnionsMol: 0,
    });
    expect(base.ph).toBeCloseTo(13, 2); // NaOH 0,1 mol/L → 13,00 exactement (avant 0.11.1 : 13,30)
  });

  it("ne double pas la charge des électrolytes forts (pH et conductivité de référence)", () => {
    // Non-régression 0.11.1 : les ions Cl⁻ / Na⁺ de HCl et NaOH étaient comptés deux fois
    // (SPECIES_FIXED_CHARGE + ajout « espèce forte »), ce qui donnait pH 0,70 et 13,30.
    const run = (speciesId: string, concentrationMPerL: number, volumeMl = 100) =>
      runReactions({
        contents: [
          {
            speciesId,
            mol: (concentrationMPerL * volumeMl) / 1000,
            volumeMl,
            concentrationMPerL,
          },
        ],
        volumeMl,
        temperatureC: 25,
        stirring: true,
        heating: false,
      });

    const hcl = run("chlorure-d-hydrogene", 0.1);
    expect(hcl.ph).toBeCloseTo(1, 2);
    // σ(HCl 0,1 mol/L) ≈ Λ°(H₃O⁺) + Λ°(Cl⁻) = 350 + 76 = 426 S·cm²·mol⁻¹ → ≈ 42,6 mS/cm.
    expect(hcl.conductivityMSmPerCm).toBeGreaterThan(35);
    expect(hcl.conductivityMSmPerCm).toBeLessThan(50);

    const naoh = run("hydroxyde-de-sodium", 0.1);
    expect(naoh.ph).toBeCloseTo(13, 2);
    // σ(NaOH 0,1 mol/L) ≈ 50,1 + 199 = 249 S·cm²·mol⁻¹ → ≈ 25 mS/cm.
    expect(naoh.conductivityMSmPerCm).toBeGreaterThan(20);
    expect(naoh.conductivityMSmPerCm).toBeLessThan(30);

    // Un acide faible reste correctement dissocié à ~1 % : sa conductivité ne doit pas être
    // celle d'un électrolyte fort (≈ 42 mS/cm) mais celle de sa fraction ionisée.
    const acetic = run("acide-acetique", 0.1);
    expect(acetic.ph).toBeCloseTo(2.88, 1);
    expect(acetic.conductivityMSmPerCm).toBeLessThan(2);

    // Sel neutre : pH 7 et conductivité ionique réelle (NaCl 0,1 mol/L ≈ 12,6 mS/cm).
    const nacl = run("chlorure-de-sodium", 0.1);
    expect(nacl.ph).toBeCloseTo(7, 2);
    expect(nacl.conductivityMSmPerCm).toBeGreaterThan(10);
    expect(nacl.conductivityMSmPerCm).toBeLessThan(15);

    // Équivalence acide fort / base forte : neutralité exacte conservée.
    const equi = runReactions({
      contents: [
        { speciesId: "chlorure-d-hydrogene", mol: 0.01, volumeMl: 100, concentrationMPerL: 0.1 },
        { speciesId: "hydroxyde-de-sodium", mol: 0.01, volumeMl: 100, concentrationMPerL: 0.1 },
      ],
      volumeMl: 200,
      temperatureC: 25,
      stirring: true,
      heating: false,
    });
    expect(equi.ph).toBeCloseTo(7, 2);
  });

  it("respecte l'équation d'Henderson-Hasselbalch à demi-neutralisation d'un acide faible", () => {
    // Acide acétique 0,1 mol/L à demi-neutralisé : pH = pKa = 4,76 (charge nette compensée par Na⁺).
    const res = computePh({
      volumeL: 1,
      acidsMol: [{ id: "acide-acetique", mol: 0.1, pka: 4.76 }],
      basesMol: [],
      spectatorCationsMol: 0.05,
      spectatorAnionsMol: 0,
    });
    expect(res.ph).toBeGreaterThan(4.5);
    expect(res.ph).toBeLessThan(5.1);
    expect(dissociatedFraction(4.76, 4.76)).toBeCloseTo(0.5, 2);
  });

  it("produit un saut de pH à l'équivalence d'un titrage acide fort / base forte", () => {
    const points = buildTitrationCurve(
      [
        { kind: "add", speciesId: "chlorure-d-hydrogene", volumeMl: 20, concentrationMPerL: 0.1 },
        // Excès de soude de 25 % : après l'équivalence (40 mL cumulés), le pH devient franchement basique.
        { kind: "add", speciesId: "hydroxyde-de-sodium", volumeMl: 25, concentrationMPerL: 0.1 },
      ],
      25,
    );
    expect(points.length).toBeGreaterThan(20);
    const equi = detectEquivalence(points);
    expect(equi).not.toBeNull();
    // 20 mL d'acide 0,1 mol/L sont neutralisés par 20 mL de soude 0,1 mol/L (cumul : 40 mL).
    expect(equi!).toBeGreaterThan(36);
    expect(equi!).toBeLessThan(42);
    const acidic = points.find((p) => p.volumeMl <= 20);
    const basic = points[points.length - 1];
    expect(acidic!.ph).toBeLessThan(3);
    expect(basic!.ph).toBeGreaterThan(11);
  });
});

describe("@nexus-lab/wetlab-engine — réactions du laboratoire", () => {
  it("précipite l'hydroxyde de cuivre(II) avec la soude et colore le mélange", async () => {
    const res = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 40 },
          { kind: "add", speciesId: "sulfate-de-cuivre", volumeMl: 10, concentrationMPerL: 0.1 },
          { kind: "add", speciesId: "hydroxyde-de-sodium", volumeMl: 20, concentrationMPerL: 0.1 },
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const precip = res.value.reactions.find((r) => r.id === "precipitation-cuoh2");
    expect(precip).toBeDefined();
    expect(res.value.solution.turbidity).toBeGreaterThan(0);
    expect(res.value.metrics.some((m) => m.labelFr === "Précipité")).toBe(true);
  });

  it("oxyde le fer par les ions Cu²⁺ (couples rédox documentés) et dépose du cuivre", async () => {
    const res = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 40 },
          { kind: "add", speciesId: "sulfate-de-cuivre", volumeMl: 10, concentrationMPerL: 0.1 },
          { kind: "add", speciesId: "fer", volumeMl: 0, massG: 0.5 },
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const redox = res.value.reactions.find((r) => r.id === "redox-fe-cu2");
    expect(redox).toBeDefined();
    expect(redox!.equation).toContain("Fe");
    expect(res.value.solution.turbidity).toBeGreaterThan(0);
  });

  it("dégage du CO₂ lorsqu'un acide rencontre un carbonate", async () => {
    const res = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 40 },
          { kind: "add", speciesId: "carbonate-de-sodium", volumeMl: 0, massG: 0.5 },
          { kind: "add", speciesId: "acide-acetique", volumeMl: 10, concentrationMPerL: 1 },
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.solution.bubbling).toBe(true);
    expect(res.value.reactions.some((r) => r.id === "decomposition-carbonate")).toBe(true);
  });

  it("borne la conversion de l'estérification par l'équilibre (K ≈ 4)", async () => {
    const res = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "acide-acetique", volumeMl: 25, concentrationMPerL: 0.2 },
          { kind: "add", speciesId: "ethanol", volumeMl: 25, concentrationMPerL: 0.2 },
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const ester = res.value.reactions.find((r) => r.id === "esterification-ethyl-acetate");
    expect(ester).toBeDefined();
    expect(ESTERIFICATION_K).toBe(4);
    // Conversion d'équilibre pour des concentrations égales : x/(a−x) = √K → ≈ 66,7 %.
    expect(ester!.convertedPercent).toBeGreaterThan(60);
    expect(ester!.convertedPercent).toBeLessThan(72);
  });

  it("teinte le mélange selon la zone de virage de l'indicateur présent", async () => {
    const acide = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 40 },
          { kind: "add", speciesId: "acide-acetique", volumeMl: 20, concentrationMPerL: 0.1 },
          { kind: "add", speciesId: "indicateur-bbt", volumeMl: 1, concentrationMPerL: 0.01 },
        ],
      }),
    );
    const basique = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 40 },
          { kind: "add", speciesId: "hydroxyde-de-sodium", volumeMl: 20, concentrationMPerL: 0.1 },
          { kind: "add", speciesId: "indicateur-bbt", volumeMl: 1, concentrationMPerL: 0.01 },
        ],
      }),
    );
    expect(acide.ok && basique.ok).toBe(true);
    if (!acide.ok || !basique.ok) return;
    expect(acide.value.solution.colorLabelFr).toContain("Bleu de bromothymol");
    expect(acide.value.solution.colorHex).toBe("#e8e34a"); // jaune en milieu acide
    expect(basique.value.solution.colorHex).toBe("#2f7bff"); // bleu en milieu basique
  });

  it("signale un débordement de verrerie sans interrompre le calcul", async () => {
    const res = await engine.run(
      input({
        vesselId: "tube",
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 15 },
          { kind: "add", speciesId: "eau", volumeMl: 15 },
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.warningsFr.some((w) => /Débordement/i.test(w))).toBe(true);
    expect(res.value.solution.volumeMl).toBe(30);
  });

  it("refuse une entrée invalide avec des métadonnées complètes", async () => {
    const res = await engine.run({ experiment: { vesselId: "becher", steps: [{ kind: "add", speciesId: "inconnue", volumeMl: 10 }], tools: [] } });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.metadata.status).toBe("error");
    expect(isCompleteMetadata(res.metadata)).toBe(true);
  });
});

describe("@nexus-lab/wetlab-engine — indicateurs, organismes et animations", () => {
  it("associe la couleur de l'indicateur à sa zone de virage", () => {
    const bbt = INDICATORS.find((i) => i.speciesId === "indicateur-bbt")!;
    expect(indicatorColor(2, bbt).hex).toBe(bbt.acidColor);
    expect(indicatorColor(12, bbt).hex).toBe(bbt.baseColor);
    const mid = indicatorColor((bbt.range[0] + bbt.range[1]) / 2, bbt);
    expect(mid.labelFr).toContain("virage");
  });

  it("fait varier l'indicateur d'activité d'un organisme modèle hors zone de confort", () => {
    const comfortable = organismResponse({
      organismId: "daphnie",
      ph: 7.5,
      temperatureC: 21,
      osmolarityMOsm: 60,
      ethanolFraction: 0,
    });
    const stressed = organismResponse({
      organismId: "daphnie",
      ph: 2.5,
      temperatureC: 40,
      osmolarityMOsm: 900,
      ethanolFraction: 0.15,
    });
    expect(comfortable.factor).toBeGreaterThan(stressed.factor);
    expect(stressed.severity).toBeGreaterThan(comfortable.severity);
    expect(estimateOsmolarity([{ particles: 3, mmolPerL: 100 }])).toBe(300);
  });

  it("produit une séquence d'animation reproductible et cohérente", async () => {
    const res = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 60 },
          { kind: "add", speciesId: "carbonate-de-sodium", volumeMl: 0, massG: 1 },
          { kind: "add", speciesId: "acide-acetique", volumeMl: 20, concentrationMPerL: 1 },
        ],
        modelOrganismId: "levure",
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const frames = res.value.animation;
    expect(frames).toHaveLength(12);
    expect(frames[0]!.t).toBe(0);
    expect(frames[frames.length - 1]!.t).toBeCloseTo(ANIMATION_DURATION_S, 5);
    // Niveau de remplissage croissant puis stable
    expect(frames[frames.length - 1]!.fillLevel).toBeGreaterThan(frames[0]!.fillLevel);
    expect(frames.some((f) => f.bubbleIntensity > 0)).toBe(true);
    expect(frames.every((f) => f.captionFr.length > 0)).toBe(true);
    // Déterminisme : deux appels donnent exactement la même séquence.
    const again = await engine.run(
      input({
        steps: [
          { kind: "add", speciesId: "eau", volumeMl: 60 },
          { kind: "add", speciesId: "carbonate-de-sodium", volumeMl: 0, massG: 1 },
          { kind: "add", speciesId: "acide-acetique", volumeMl: 20, concentrationMPerL: 1 },
        ],
        modelOrganismId: "levure",
      }),
    );
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.value.animation).toEqual(frames);
    expect(res.value.organism).not.toBeNull();
    expect(res.value.organism!.disclaimerFr).toContain("pédagogique");
  });

  it("génère des étapes de schéma réactionnel à partir d'une équation", () => {
    const steps = buildSchematicSteps("CH3COOH + C2H5OH <-> CH3COOC2H5 + H2O");
    expect(steps).toHaveLength(3);
    expect(steps[0]!.captionFr).toContain("CH3COOH");
    expect(steps[2]!.highlight).toBe("products");
  });

  it("construit la séquence d'animation d'un mélange sans réaction", () => {
    const frames = buildAnimation({
      solution: { volumeMl: 100, colorHex: "#bde9ff", colorLabelFr: "incolore", amountsMolMmol: {}, turbidity: 0, bubbling: false },
      capacityMl: 250,
      records: [],
    });
    expect(frames.at(-1)!.fillLevel).toBeCloseTo(0.4, 2);
    expect(frames.every((f) => f.bubbleIntensity === 0)).toBe(true);
  });
});

describe("@nexus-lab/wetlab-engine — atelier de synthèse", () => {
  it("calcule la masse molaire et la composition massique d'une formule", () => {
    const mol = buildMolecule({ atoms: { C: 6, H: 12, O: 6 }, atomicWeights: ATOMIC_WEIGHTS });
    expect(mol.formula).toBe("C6H12O6");
    expect(mol.molarMassGPerMol).toBeCloseTo(180.156, 2);
    expect(mol.compoundCode).toMatch(/^NX-\d{5}$/);
    expect(mol.proposedNameFr).toBe("Glucose");
    expect(mol.families[0]?.familyId).toBe("alcools");
  });

  it("refuse une formule impossible par excès d'hydrogène et le signale", () => {
    const mol = buildMolecule({ atoms: { C: 1, H: 6 }, atomicWeights: ATOMIC_WEIGHTS });
    expect(mol.warningsFr.some((w) => /excès d'hydrogène/i.test(w))).toBe(true);
  });

  it("détecte les familles fonctionnelles et le degré d'insaturation", () => {
    expect(detectFamilies({ C: 2, H: 4, O: 2 })[0]?.familyId).toBe("acides-carboxyliques");
    expect(detectFamilies({ C: 2, H: 6, O: 1 })[0]?.familyId).toBe("alcools");
    expect(detectFamilies({ C: 7, H: 9, N: 1 }).some((f) => f.familyId === "amines")).toBe(true);
    const benzene = buildMolecule({ atoms: { C: 6, H: 6 }, atomicWeights: ATOMIC_WEIGHTS });
    expect(benzene.properties.find((p) => p.labelFr.includes("insaturation"))?.value).toBe(4);
  });

  it("respecte la notation de Hill et ne devine pas une masse indisponible", () => {
    expect(hillFormula({ O: 2, H: 2 })).toBe("H2O2");
    expect(hillFormula({ C: 2, H: 6, O: 1 })).toBe("C2H6O");
    const unknown = buildMolecule({ atoms: { Og: 1, H: 2 }, atomicWeights: ATOMIC_WEIGHTS, knownSymbols: KNOWN_SYMBOLS });
    expect(unknown.composition.Og).toBeUndefined();
    expect(unknown.warningsFr.some((w) => /tableau périodique/i.test(w))).toBe(true);
  });
});

describe("@nexus-lab/wetlab-engine — intégration et catalogue", () => {
  it("décrit un laboratoire complet : verrerie, instruments, familles, organismes, expériences", () => {
    expect(VESSELS.length).toBeGreaterThanOrEqual(5);
    expect(LAB_TOOLS.length).toBeGreaterThanOrEqual(7);
    expect(MODEL_ORGANISMS.length).toBeGreaterThanOrEqual(4);
    expect(MOLECULE_FAMILIES.length).toBeGreaterThanOrEqual(5);
    expect(LAB_EXPERIMENTS.length).toBeGreaterThanOrEqual(7);
    // Chaque espèce d'une expérience existe dans le catalogue.
    for (const exp of LAB_EXPERIMENTS) {
      for (const id of exp.speciesIds) {
        expect(SPECIES.some((s) => s.id === id), `espèce manquante : ${id}`).toBe(true);
      }
    }
    // Aucune substance dangereuse : pas de toxique/explosif dans les libellés.
    for (const s of SPECIES) {
      expect(s.labelFr).not.toMatch(/toxique|explosif|cyanure|arsenic|mercure/i);
    }
  });

  it("convertit les ajouts solides en moles via la masse molaire documentée", () => {
    const warnings: string[] = [];
    const contents = stepsToContents(
      [
        { kind: "add", speciesId: "chlorure-de-sodium", volumeMl: 0, massG: 5.844 },
        { kind: "add", speciesId: "eau", volumeMl: 100 },
        { kind: "add", speciesId: "benzene", volumeMl: 10 },
      ],
      warnings,
    );
    expect(contents).toHaveLength(2);
    expect(contents[0]!.mol).toBeCloseTo(0.1, 3);
    expect(warnings.some((w) => /versable/i.test(w))).toBe(true);
  });

  it("retourne un compte rendu complet et exportable en CSV", async () => {
    const request = input({
      steps: [
        { kind: "add", speciesId: "acide-acetique", volumeMl: 20, concentrationMPerL: 0.1 },
        { kind: "add", speciesId: "indicateur-phenolphtaleine", volumeMl: 1, concentrationMPerL: 0.01 },
        { kind: "add", speciesId: "hydroxyde-de-sodium", volumeMl: 20, concentrationMPerL: 0.1 },
      ],
      modelOrganismId: "parametie",
    });
    const res = await engine.run({ ...request, moleculeAtoms: { C: 2, H: 6, O: 1 } });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.metadata.engine).toBe(WETLAB_ENGINE_ID);
    expect(res.metadata.modelLevel).toBe("L1");
    expect(isCompleteMetadata(res.metadata)).toBe(true);
    expect(res.value.summaryFr.length).toBeGreaterThan(40);
    expect(res.value.safetyNoticeFr).toContain("virtuel");
    expect(res.value.molecule?.formula).toBe("C2H6O");
    expect(res.value.titrationCurve.length).toBeGreaterThan(10);
    const csv = labToCsv(res.value);
    expect(csv.split("\n")[0]).toBe("type,volume_mL,ph,conductivite_mS_cm,couleur");
    expect(csv).toContain("metrique");
  });
});
