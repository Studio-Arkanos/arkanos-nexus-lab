import { describe, expect, it } from "vitest";
import { atomCount, formulaSegments, parseFormula } from "./formula";

describe("parseFormula", () => {
  it("analyse des formules simples", () => {
    const r = parseFormula("H2O");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.counts).toEqual({ H: 2, O: 1 });
  });
  it("gère les parenthèses imbriquées", () => {
    const r = parseFormula("Ca(OH)2");
    expect(r.ok && r.value.counts).toEqual({ Ca: 1, O: 2, H: 2 });
    const r2 = parseFormula("Mg3(PO4)2");
    expect(r2.ok && r2.value.counts).toEqual({ Mg: 3, P: 2, O: 8 });
    const r3 = parseFormula("K4[Fe(CN)6]");
    expect(r3.ok && r3.value.counts).toEqual({ K: 4, Fe: 1, C: 6, N: 6 });
  });
  it("gère les hydrates", () => {
    const r = parseFormula("CuSO4·5H2O");
    expect(r.ok && r.value.counts).toEqual({ Cu: 1, S: 1, O: 9, H: 10 });
  });
  it("lit la charge terminale (formes non ambiguës)", () => {
    const so4 = parseFormula("SO4 2-");
    expect(so4.ok && so4.value.charge).toBe(-2);
    expect(so4.ok && so4.value.counts).toEqual({ S: 1, O: 4 });
    const so4b = parseFormula("SO4^2-");
    expect(so4b.ok && so4b.value.charge).toBe(-2);
    const nh4 = parseFormula("NH4 +");
    expect(nh4.ok && nh4.value.charge).toBe(1);
    expect(nh4.ok && nh4.value.counts).toEqual({ N: 1, H: 4 });
    const nh4pc = parseFormula("H4N+");
    expect(nh4pc.ok && nh4pc.value.charge).toBe(1);
    const fe = parseFormula("Fe^3+");
    expect(fe.ok && fe.value.counts).toEqual({ Fe: 1 });
    expect(fe.ok && fe.value.charge).toBe(3);
    // Convention PubChem (signe puis chiffres)
    const pc = parseFormula("O4S-2");
    expect(pc.ok && pc.value.charge).toBe(-2);
    expect(pc.ok && pc.value.counts).toEqual({ O: 4, S: 1 });
    const cl = parseFormula("Cl-");
    expect(cl.ok && cl.value.charge).toBe(-1);
  });
  it("refuse une charge ambiguë (chiffres collés au signe)", () => {
    const r = parseFormula("SO42-");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/ambigu/);
    expect(parseFormula("Fe3+").ok).toBe(false);
    expect(parseFormula("NH4+").ok).toBe(false);
  });
  it("refuse les entrées invalides", () => {
    expect(parseFormula("").ok).toBe(false);
    expect(parseFormula("H2O)").ok).toBe(false);
    expect(parseFormula("(H2O").ok).toBe(false);
    expect(parseFormula("h2o").ok).toBe(false);
    expect(parseFormula("C0").ok).toBe(false);
  });
  it("compte les atomes", () => {
    const r = parseFormula("C9H8O4");
    expect(r.ok && atomCount(r.value.counts)).toBe(21);
  });
  it("segmente pour l'affichage", () => {
    expect(formulaSegments("C9H8O4")).toEqual([
      { text: "C", kind: "sym" },
      { text: "9", kind: "sub" },
      { text: "H", kind: "sym" },
      { text: "8", kind: "sub" },
      { text: "O", kind: "sym" },
      { text: "4", kind: "sub" },
    ]);
    expect(formulaSegments("NH4+")).toEqual([
      { text: "N", kind: "sym" },
      { text: "H", kind: "sym" },
      { text: "4", kind: "sub" },
      { text: "+", kind: "sup" },
    ]);
  });
});
