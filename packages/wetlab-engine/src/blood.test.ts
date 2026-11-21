/**
 * Tests du modèle « sang & composantes » : bornes, monotonie, cohérence du pH plasmatique,
 * absence de vocabulaire clinique et reproductibilité de la chronologie.
 */
import { describe, expect, it } from "vitest";
import {
  BLOOD_BASELINE,
  BLOOD_COMPONENTS,
  bloodResponse,
  buildBloodTimeline,
  plasmaPhWithAcidLoad,
} from "./blood";

const REPOS = {
  ph: 7.4,
  temperatureC: 37,
  osmolarityMOsm: 290,
  organicLoad: 0,
  particles: 0,
  acidLoadMmolPerL: 0,
};

describe("sang & composantes", () => {
  it("décrit quatre composantes avec des indices de repos cohérents", () => {
    expect(BLOOD_COMPONENTS.map((c) => c.id)).toEqual(["erythrocytes", "thrombocytes", "leucocytes", "plasma"]);
    const res = bloodResponse(REPOS);
    expect(res.components).toHaveLength(4);
    for (const c of res.components) {
      expect(Number.isFinite(c.observed)).toBe(true);
      if (c.id !== "plasma") expect(c.observed).toBe(100);
    }
    expect(res.plasmaPh).toBeCloseTo(7.4, 1);
    expect(res.disturbanceIndex).toBeLessThan(15);
  });

  it("calcule le pH plasmatique par Henderson–Hasselbalch sous charge acide", () => {
    const resting = plasmaPhWithAcidLoad(0);
    expect(resting.ph).toBeGreaterThan(7.35);
    expect(resting.ph).toBeLessThan(7.45);
    expect(resting.bicarbonateRemaining).toBeCloseTo(BLOOD_BASELINE.bicarbonateMmolPerL, 0);

    const loaded = plasmaPhWithAcidLoad(12);
    expect(loaded.ph).toBeLessThan(resting.ph);
    expect(loaded.bicarbonateRemaining).toBeLessThan(resting.bicarbonateRemaining);

    const saturated = plasmaPhWithAcidLoad(40);
    expect(saturated.bicarbonateRemaining).toBeGreaterThanOrEqual(0.5);
    expect(saturated.ph).toBeGreaterThanOrEqual(5);
  });

  it("fait chuter la déformabilité en milieu hypertonique et monte l'activation plaquettaire", () => {
    const isotonic = bloodResponse(REPOS);
    const hypertonic = bloodResponse({ ...REPOS, osmolarityMOsm: 520 });
    const erythroIso = isotonic.components.find((c) => c.id === "erythrocytes")!;
    const erythroHyper = hypertonic.components.find((c) => c.id === "erythrocytes")!;
    expect(erythroHyper.observed).toBeLessThan(erythroIso.observed);

    const particles = bloodResponse({ ...REPOS, particles: 0.8 });
    const thrombo = particles.components.find((c) => c.id === "thrombocytes")!;
    expect(thrombo.observed).toBeGreaterThan(100);

    const cold = bloodResponse({ ...REPOS, temperatureC: 15 });
    const leuco = cold.components.find((c) => c.id === "leucocytes")!;
    expect(leuco.observed).toBeLessThan(100);
  });

  it("borne tous les indices et n'expose aucun vocabulaire de toxicité ou de clinique", () => {
    const extreme = bloodResponse({
      ph: 1,
      temperatureC: 70,
      osmolarityMOsm: 3000,
      organicLoad: 5,
      particles: 4,
      acidLoadMmolPerL: 200,
    });
    for (const c of extreme.components) {
      if (c.id === "plasma") continue;
      expect(c.observed).toBeGreaterThanOrEqual(15);
      expect(c.observed).toBeLessThanOrEqual(220);
    }
    expect(extreme.disturbanceIndex).toBeGreaterThanOrEqual(0);
    expect(extreme.disturbanceIndex).toBeLessThanOrEqual(100);
    const text = JSON.stringify(extreme).toLowerCase();
    // Aucune valeur de toxicité ni consigne clinique : le vocabulaire interdit n'apparaît qu'en négation.
    expect(text).not.toMatch(/dl50|dose létale|posologie|à administrer/);
    expect(extreme.disclaimerFr.toLowerCase()).toMatch(/aucune numération|pédagogique/);
    expect(extreme.disclaimerFr.toLowerCase()).toMatch(/aucun diagnostic/);
  });

  it("produit une chronologie déterministe, croissante puis stabilisée", () => {
    const input = { ...REPOS, acidLoadMmolPerL: 10, particles: 0.5 };
    const a = buildBloodTimeline(input, 12);
    const b = buildBloodTimeline(input, 12);
    expect(a).toEqual(b);
    expect(a).toHaveLength(12);
    expect(a[0]!.plateletActivation).toBeLessThan(a[a.length - 1]!.plateletActivation);
    expect(a[0]!.plasmaPh).toBeCloseTo(7.4, 1);
    expect(a[a.length - 1]!.plasmaPh).toBeLessThan(a[0]!.plasmaPh);
    for (const f of a) {
      expect(f.hemolysis).toBeGreaterThanOrEqual(0);
      expect(f.hemolysis).toBeLessThanOrEqual(1);
      expect(f.captionFr.length).toBeGreaterThan(5);
    }
  });
});
