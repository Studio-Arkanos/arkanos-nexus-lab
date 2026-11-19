import { describe, expect, it } from "vitest";
import elementsDataset from "../../../scientific-data/periodic-table/elements.json";
import waterRecord from "../../../scientific-data/reference-compounds/records/eau.json";
import aspirinRecord from "../../../scientific-data/reference-compounds/records/aspirine.json";
import type { ChemicalElement } from "@nexus-lab/domain";
import {
  DEFAULT_ELEMENT_COLOR,
  ELEMENT_COLORS,
  angleDeg,
  atomCount,
  bondLengths,
  bondOrderSummary,
  distance,
  electronShells,
  elementColor,
  elementColorMap,
  extentOf,
  formatHillFormula,
  formulaSegments,
  framing,
  FRAMING_PADDING_A,
  hexToInt,
  massComposition,
  measure,
  molarMass,
  parseFormula,
  parseSdf,
  serializeSdfV2000,
  THREEDMOL_MIN_FIT_A,
  valenceElectronsApprox,
} from "./index";

const elementMap = new Map<string, ChemicalElement>(
  (elementsDataset.elements as ChemicalElement[]).map((el) => [el.symbol, el]),
);

describe("formula-v1 & Hill", () => {
  it("analyse formules, hydrates, parenthèses et charges", () => {
    const h2o = parseFormula("H2O");
    expect(h2o.ok && h2o.value.counts).toEqual({ H: 2, O: 1 });
    const cuso4 = parseFormula("CuSO4·5H2O");
    expect(cuso4.ok && cuso4.value.counts).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
    const so4 = parseFormula("SO4 2-");
    expect(so4.ok && so4.value.charge).toBe(-2);
    expect(parseFormula("SO42-").ok).toBe(false);
    expect(atomCount({ C: 9, H: 8, O: 4 })).toBe(21);
  });

  it("formate correctement selon le système de Hill", () => {
    expect(formatHillFormula({ O: 4, H: 8, C: 9 })).toBe("C9H8O4");
    expect(formatHillFormula({ O: 1, H: 2 })).toBe("H2O");
    expect(formatHillFormula({ N: 1, H: 4 }, 1)).toBe("H4N+");
    expect(formatHillFormula({ S: 1, O: 4 }, -2)).toBe("O4S-2");
  });

  it("segmente les formules pour affichage", () => {
    expect(formulaSegments("C9H8O4")).toEqual([
      { text: "C", kind: "sym" },
      { text: "9", kind: "sub" },
      { text: "H", kind: "sym" },
      { text: "8", kind: "sub" },
      { text: "O", kind: "sym" },
      { text: "4", kind: "sub" },
    ]);
  });
});

describe("mass-v1 & mass-composition-v1", () => {
  it("calcule masse molaire et composition massique (%) de l'eau et de l'aspirine", () => {
    const h2o = molarMass("H2O", elementMap);
    expect(h2o.ok).toBe(true);
    if (h2o.ok) {
      expect(h2o.value.value).toBeCloseTo(18.015, 3);
      const sumPct = h2o.value.contributions.reduce((s, c) => s + c.massPercent, 0);
      expect(sumPct).toBeCloseTo(100, 1);
      const o = h2o.value.contributions.find((c) => c.symbol === "O")!;
      expect(o.massPercent).toBeCloseTo(88.81, 1);
    }

    const comp = massComposition("C9H8O4", elementMap);
    expect(comp.ok).toBe(true);
    if (comp.ok) {
      expect(comp.value.totalMolarMass).toBeCloseTo(180.159, 2);
      expect(comp.value.contributions[0]?.symbol).toBe("C");
      expect(comp.value.contributions[0]?.massPercent).toBeCloseTo(60.0, 1);
    }
  });
});

describe("sdf V2000 lecture & sérialisation", () => {
  it("parse puis resérialise l'eau et l'aspirine sans perte de connectivité ni de charge", () => {
    const w = parseSdf(waterRecord.structures.sdf2d as string);
    expect(w.ok).toBe(true);
    if (w.ok) {
      expect(w.value.atoms).toHaveLength(3);
      expect(w.value.bonds).toHaveLength(2);
      const molText = serializeSdfV2000({
        title: "Eau test",
        atoms: w.value.atoms,
        bonds: w.value.bonds,
      });
      const roundtrip = parseSdf(molText);
      expect(roundtrip.ok).toBe(true);
      if (roundtrip.ok) {
        expect(roundtrip.value.elementCounts).toEqual({ O: 1, H: 2 });
        expect(roundtrip.value.bonds).toHaveLength(2);
      }
    }

    const asp = parseSdf(aspirinRecord.structures.sdf3d as string);
    expect(asp.ok).toBe(true);
    if (asp.ok) {
      expect(asp.value.elementCounts).toEqual({ C: 9, H: 8, O: 4 });
      expect(Object.values(bondOrderSummary(asp.value)).reduce((a, b) => a + b, 0)).toBe(asp.value.bonds.length);
    }
  });

  it("préserve les charges formelles via M  CHG lors du roundtrip V2000", () => {
    const molText = serializeSdfV2000({
      title: "Ammonium",
      atoms: [
        { symbol: "N", x: 0, y: 0, charge: 1 },
        { symbol: "H", x: 1, y: 0, charge: 0 },
        { symbol: "H", x: -1, y: 0, charge: 0 },
        { symbol: "H", x: 0, y: 1, charge: 0 },
        { symbol: "H", x: 0, y: -1, charge: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 },
        { a: 1, b: 3, order: 1 },
        { a: 1, b: 4, order: 1 },
        { a: 1, b: 5, order: 1 },
      ],
    });
    const parsed = parseSdf(molText);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.formalCharge).toBe(1);
      expect(parsed.value.atoms[0]?.charge).toBe(1);
    }
  });
});

describe("electrons, geometry3d & elementColors", () => {
  it("développe des configurations électroniques", () => {
    const fe = electronShells("[Ar] 4s2 3d6");
    expect(fe.ok && fe.value.shells).toEqual([2, 8, 14, 2]);
    expect(valenceElectronsApprox([2, 8, 14, 2], "d")).toBeNull();
    expect(valenceElectronsApprox([2, 6], "p")).toBe(6);
  });

  it("calcule distances, angles et cadrage", () => {
    expect(distance({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 })).toBe(5);
    expect(angleDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toBeCloseTo(90, 8);
    expect(measure([
      { index: 1, symbol: "O", x: 0, y: 0, z: 0 },
      { index: 2, symbol: "H", x: 1, y: 0, z: 0 },
    ])?.kind).toBe("distance");
    const p = parseSdf(waterRecord.structures.sdf3d as string);
    expect(p.ok).toBe(true);
    if (p.ok) expect(bondLengths(p.value)).toHaveLength(2);
    const e = extentOf([
      { x: -0.8, y: 0, z: 0 },
      { x: 0.8, y: 0, z: 0 },
    ])!;
    expect(framing(e, 0.41).zoomFactor).toBeCloseTo(THREEDMOL_MIN_FIT_A / (0.8 + 0.41 + FRAMING_PADDING_A), 2);
  });

  it("fournit une palette contrastée valide", () => {
    expect(elementColor("C")).toBe(ELEMENT_COLORS.C);
    expect(elementColor("Xx")).toBe(DEFAULT_ELEMENT_COLOR);
    expect(hexToInt("#35e0ff")).toBe(0x35e0ff);
    expect(elementColorMap(["H", "O"]).O).toBe(hexToInt(ELEMENT_COLORS.O!));
  });
});
