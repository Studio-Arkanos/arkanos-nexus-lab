import { describe, expect, it } from "vitest";
import { elementRepository } from "./elementRepository";
import { molarMass } from "./mass";

/**
 * Valeurs de référence : somme des masses atomiques conventionnelles PubChem/IUPAC
 * (H 1.0080, C 12.011, O 15.999, N 14.007, Na 22.990, Cl 35.45), arrondi à 3 décimales.
 * Tolérance : 0.01 g/mol par rapport aux masses molaires PubChem publiées.
 */
describe("molarMass", () => {
  const map = elementRepository.symbolMap();
  it("eau ≈ 18.015 g/mol", () => {
    const r = molarMass("H2O", map);
    expect(r.ok).toBe(true);
    if (r.ok) expect(Math.abs(r.value.value - 18.015)).toBeLessThan(0.01);
  });
  it("dioxyde de carbone ≈ 44.009 g/mol", () => {
    const r = molarMass("CO2", map);
    if (r.ok) expect(Math.abs(r.value.value - 44.009)).toBeLessThan(0.01);
    expect(r.ok).toBe(true);
  });
  it("aspirine C9H8O4 ≈ 180.16 g/mol (PubChem : 180.16)", () => {
    const r = molarMass("C9H8O4", map);
    expect(r.ok).toBe(true);
    if (r.ok) expect(Math.abs(r.value.value - 180.16)).toBeLessThan(0.01);
  });
  it("chlorure de sodium ≈ 58.44 g/mol", () => {
    const r = molarMass("NaCl", map);
    expect(r.ok).toBe(true);
    if (r.ok) expect(Math.abs(r.value.value - 58.44)).toBeLessThan(0.01);
  });
  it("refuse un symbole inconnu", () => {
    const r = molarMass("Xx2", map);
    expect(r.ok).toBe(false);
  });
  it("signale « non pris en charge » si une masse standard manque", () => {
    // Les éléments synthétiques ont une masse PubChem (nombre de masse) : on force un cas sans masse.
    const custom = new Map(map);
    const og = custom.get("Og");
    if (og) custom.set("Og", { ...og, atomicWeight: null });
    const r = molarMass("Og", custom);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.unsupported).toBe(true);
  });
  it("expose les contributions et la version du modèle", () => {
    const r = molarMass("CH4", map);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.modelVersion).toBe("mass-v1");
      expect(r.value.contributions.map((c) => c.symbol).sort()).toEqual(["C", "H"]);
    }
  });
});
