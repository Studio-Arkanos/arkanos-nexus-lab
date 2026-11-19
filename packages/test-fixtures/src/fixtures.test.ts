import { describe, expect, it } from "vitest";
import elementsDataset from "../../../scientific-data/periodic-table/elements.json";
import type { ChemicalElement } from "@nexus-lab/domain";
import { molarMass } from "@nexus-lab/chemistry";
import {
  EXACT_MASS_FIXTURES,
  EXPERIMENTAL_GEOMETRY_FIXTURES,
  MOLAR_MASS_FIXTURES,
  STRUCTURE_VALIDATION_FIXTURES,
} from "./index";

const elements = new Map<string, ChemicalElement>(
  (elementsDataset.elements as ChemicalElement[]).map((e) => [e.symbol, e]),
);

describe("@nexus-lab/test-fixtures (provenance & cohérence)", () => {
  it("toutes les fixtures portent source, url, retrievedAt, unit et rounding", () => {
    for (const f of [...MOLAR_MASS_FIXTURES, ...EXACT_MASS_FIXTURES, ...STRUCTURE_VALIDATION_FIXTURES]) {
      expect(f.source.length).toBeGreaterThan(5);
      expect(f.url).toMatch(/^https:\/\//);
      expect(Number.isNaN(Date.parse(f.retrievedAt))).toBe(false);
      expect(f.unit.length).toBeGreaterThan(0);
      expect(f.rounding.length).toBeGreaterThan(0);
    }
    expect(EXPERIMENTAL_GEOMETRY_FIXTURES.h2.re_A).toBe(0.74144);
    expect(EXPERIMENTAL_GEOMETRY_FIXTURES.nacl.lattice_A).toBe(5.6401);
  });

  it("les fixtures de masse molaire et de composition (%) concordent avec @nexus-lab/chemistry", () => {
    for (const f of MOLAR_MASS_FIXTURES) {
      const r = molarMass(f.formula, elements);
      expect(r.ok, f.id).toBe(true);
      if (!r.ok) continue;
      expect(Math.abs(r.value.value - f.expectedMolarMass), f.id).toBeLessThanOrEqual(f.tolerance);
      if (f.pubchemMolecularWeight !== null) {
        expect(Math.abs(r.value.value - f.pubchemMolecularWeight), `${f.id} vs PubChem`).toBeLessThanOrEqual(0.02);
      }
      for (const [sym, pct] of Object.entries(f.expectedMassPercent)) {
        const contrib = r.value.contributions.find((c) => c.symbol === sym);
        expect(contrib, `${f.id}:${sym}`).toBeDefined();
        expect(Math.abs(contrib!.massPercent - pct), `${f.id}:${sym}%`).toBeLessThanOrEqual(0.05);
      }
    }
  });
});
