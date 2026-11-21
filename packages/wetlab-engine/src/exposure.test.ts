import { describe, expect, it } from "vitest";
import {
  EXPOSURE_DISCLAIMER_FR,
  EXPOSURE_MAX_LOAD_MG_PER_L,
  EXPOSURE_MODEL_VERSION,
  compoundExposure,
  toBloodInput,
  toOrganismInput,
} from "./exposure";
import { bloodResponse } from "./blood";
import { organismResponse } from "./organism";
import { STRUCTURE_TEMPLATES, analyzeStructure } from "./structure";

const WEIGHTS: Record<string, number> = {
  H: 1.008,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  S: 32.06,
  Cl: 35.45,
  Br: 79.904,
  I: 126.904,
  P: 30.974,
};

function exposureOf(templateId: string, loadMgPerL: number) {
  const tpl = STRUCTURE_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) throw new Error(`modèle inconnu: ${templateId}`);
  const analysis = analyzeStructure(tpl.graph, WEIGHTS);
  return compoundExposure({
    composition: analysis.composition,
    molarMassGPerMol: analysis.molarMassGPerMol,
    functionalGroupIds: analysis.groups.map((g) => g.id),
    aromaticRings: 0,
    loadMgPerL,
    mediumPh: 7.4,
    mediumTemperatureC: 25,
  });
}

describe("exposition modèle d'un composé assemblé", () => {
  it("décrit une identité chimique publique et reste versionnée", () => {
    const e = exposureOf("acide-acetique", 100);
    expect(e.modelVersion).toBe(EXPOSURE_MODEL_VERSION);
    expect(e.formulaFr).toBe("C2H4O2");
    expect(e.molarMassGPerMol).toBeCloseTo(60.052, 2);
    expect(e.descriptors.map((d) => d.id)).toEqual(["polarite", "squelette-carbone", "acidite", "particules", "aromaticite"]);
    expect(e.disclaimerFr).toBe(EXPOSURE_DISCLAIMER_FR);
  });

  it("est déterministe : deux appels identiques donnent le même objet", () => {
    const a = exposureOf("benzene", 250);
    const b = exposureOf("benzene", 250);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("borne la charge d'échantillon et signale la borne", () => {
    const e = exposureOf("benzene", 99999);
    expect(e.loadMgPerL).toBe(EXPOSURE_MAX_LOAD_MG_PER_L);
    expect(e.warningsFr.join(" ")).toContain("bornée");
  });

  it("classe un squelette carboné comme peu polaire et un acide aminé comme polaire", () => {
    const benzene = exposureOf("benzene", 100);
    const glycine = exposureOf("glycine", 100);
    expect(benzene.polarityIndex).toBe(0);
    expect(glycine.polarityIndex).toBeGreaterThan(50);
  });

  it("compte les groupes acides détectés et ionise selon le pH du milieu", () => {
    const acid = exposureOf("acide-acetique", 120);
    const acidite = acid.descriptors.find((d) => d.id === "acidite");
    expect(acidite?.displayFr).toContain("1 acide(s)");
    expect(acid.acidLoadMmolPerL).toBeGreaterThan(0);
    const inAcid = compoundExposure({
      composition: { C: 2, H: 4, O: 2 },
      molarMassGPerMol: 60.052,
      functionalGroupIds: ["carboxyle"],
      loadMgPerL: 120,
      mediumPh: 2,
      mediumTemperatureC: 25,
    });
    expect(inAcid.acidLoadMmolPerL).toBeLessThan(acid.acidLoadMmolPerL);
  });

  it("ne produit jamais de grandeur de toxicité ni de dose", () => {
    const e = exposureOf("paracetamol", 200);
    const text = JSON.stringify(e).toLowerCase();
    for (const banned of ["dl50", "dose létale", "posologie", "mg/kg", "à administrer", "dose recommandée"]) {
      expect(text).not.toContain(banned);
    }
    // L'avertissement rappelle explicitement l'absence d'indication thérapeutique.
    expect(e.disclaimerFr).toContain("aucune indication thérapeutique");
  });

  it("alimente le modèle organisme sans extrapolation", () => {
    const e = exposureOf("acide-acetique", 300);
    const input = toOrganismInput(e, "daphnie", { ph: 7, temperatureC: 20, osmolarityMOsm: 40 });
    expect(input.organismId).toBe("daphnie");
    expect(input.ethanolFraction).toBeGreaterThanOrEqual(0);
    expect(input.ethanolFraction).toBeLessThanOrEqual(0.2);
    const response = organismResponse(input);
    expect(response.factor).toBeGreaterThanOrEqual(0.15);
    expect(response.factor).toBeLessThanOrEqual(2.2);
  });

  it("alimente le modèle sanguin et produit une réponse bornée", () => {
    const e = exposureOf("aspirine", 400);
    const input = toBloodInput(e, { ph: 7.4, temperatureC: 37, osmolarityMOsm: 290 });
    expect(input.acidLoadMmolPerL).toBeGreaterThanOrEqual(0);
    expect(input.particles).toBeGreaterThanOrEqual(0);
    expect(input.particles).toBeLessThanOrEqual(1);
    const blood = bloodResponse(input);
    expect(blood.disturbanceIndex).toBeGreaterThanOrEqual(0);
    expect(blood.disturbanceIndex).toBeLessThanOrEqual(100);
    expect(blood.components).toHaveLength(4);
  });

  it("reste neutre à charge nulle", () => {
    const e = exposureOf("glucose", 0);
    expect(e.concentrationMmolPerL).toBe(0);
    expect(e.acidLoadMmolPerL).toBe(0);
    expect(toBloodInput(e, { ph: 7.4, temperatureC: 37, osmolarityMOsm: 290 }).organicLoad).toBe(0);
  });

  it("signale une masse molaire indisponible au lieu d'inventer une valeur", () => {
    const e = compoundExposure({
      composition: { C: 3, H: 8 },
      molarMassGPerMol: null,
      functionalGroupIds: [],
      loadMgPerL: 50,
      mediumPh: 7,
      mediumTemperatureC: 25,
    });
    expect(e.formulaFr).toBe("C3H8");
    expect(e.molarMassGPerMol).toBeNull();
    expect(e.concentrationMmolPerL).toBe(0);
    expect(e.warningsFr.join(" ").toLowerCase()).toContain("masse molaire indisponible");
  });
});
