import { describe, expect, it } from "vitest";
import { elementRepository } from "./elementRepository";
import { detectFormat, isFormatSupported, parseMolecule } from "./moleculeParser";
import { analyzeStereo, countFragments, validateStructure, validateValence } from "./moleculeValidator";
import { computeProperty } from "./propertyCalculator";
import { parseSdf } from "./sdf";

const WATER_MOL = `962
  -OEChem-11142614522D

  3  2  0     0  0  0  0  0  0999 V2000
    2.5369   -0.1550    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0
    3.0739    0.1550    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
    2.0000    0.1550    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0
  1  2  1  0  0  0  0
  1  3  1  0  0  0  0
M  END
$$$$
`;

describe("MoleculeParser", () => {
  it("détecte et parse un SDF V2000", () => {
    expect(detectFormat(WATER_MOL)).toBe("sdf");
    const r = parseMolecule(WATER_MOL);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.atoms.length).toBe(3);
  });
  it("parseur synchrone L1 : refuse explicitement SMILES / InChI / V3000 (pris en charge en L2 par rdkit-js pour SMILES/V3000)", () => {
    const smiles = parseMolecule("CCO", "smiles");
    expect(smiles.ok).toBe(false);
    if (!smiles.ok) expect(smiles.unsupported).toBe(true);
    const inchi = parseMolecule("InChI=1S/H2O/h1H2");
    expect(inchi.ok).toBe(false);
    if (!inchi.ok) expect(inchi.unsupported).toBe(true);
    const v3 = parseMolecule("x\n\n\n  0  0  0     0  0            999 V3000\nM  END", "mol");
    expect(v3.ok).toBe(false);
    if (!v3.ok) expect(v3.unsupported).toBe(true);
    expect(isFormatSupported("smiles")).toBe(false);
    expect(isFormatSupported("sdf")).toBe(true);
  });
  it("texte vide : format non reconnu", () => {
    const r = parseMolecule("   ");
    expect(r.ok).toBe(false);
  });
});

describe("MoleculeValidator (structurel)", () => {
  const symbols = elementRepository.symbolMap();
  it("valide une structure cohérente", () => {
    const mol = parseSdf(WATER_MOL);
    expect(mol.ok).toBe(true);
    if (!mol.ok) return;
    const v = validateStructure(mol.value, symbols);
    expect(v.valid).toBe(true);
    expect(v.disconnectedFragments).toBe(1);
  });
  it("signale symbole inconnu, liaison hors limites, doublon, auto-liaison", () => {
    const mol = parseSdf(WATER_MOL);
    if (!mol.ok) return;
    const broken = {
      ...mol.value,
      atoms: mol.value.atoms.map((a, i) => (i === 1 ? { ...a, symbol: "Xx" } : a)),
      bonds: [...mol.value.bonds, { a: 1, b: 2, order: 1 }, { a: 1, b: 9, order: 1 }, { a: 3, b: 3, order: 7 }],
    };
    const v = validateStructure(broken, symbols);
    expect(v.valid).toBe(false);
    const codes = v.issues.map((i) => i.code);
    expect(codes).toContain("UNKNOWN_ELEMENT");
    expect(codes).toContain("DUPLICATE_BOND");
    expect(codes).toContain("BOND_OUT_OF_RANGE");
    expect(codes).toContain("SELF_BOND");
    expect(codes).toContain("BAD_BOND_ORDER");
  });
  it("compte les fragments (sel ionique = 2 fragments)", () => {
    const mol = parseSdf(WATER_MOL);
    if (!mol.ok) return;
    expect(countFragments({ ...mol.value, bonds: [] })).toBe(3);
  });
  it("valence et stéréochimie : non pris en charge explicitement", () => {
    const mol = parseSdf(WATER_MOL);
    if (!mol.ok) return;
    const a = validateValence(mol.value);
    const b = analyzeStereo(mol.value);
    expect(a.ok).toBe(false);
    expect(b.ok).toBe(false);
    if (!a.ok) expect(a.unsupported).toBe(true);
    if (!b.ok) expect(b.unsupported).toBe(true);
  });
});

describe("PropertyCalculator", () => {
  const symbols = elementRepository.symbolMap();
  it("masse molaire de l'eau (mass-v1) : 18.015 g/mol", () => {
    const r = computeProperty("molarMass", "H2O", symbols);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.value).toBe(18.015);
      expect(r.value.status).toBe("computed");
      expect(r.value.unit).toBe("g/mol");
    }
  });
  it("comptages", () => {
    const a = computeProperty("atomCount", "C6H12O6", symbols);
    const e = computeProperty("elementCount", "C6H12O6", symbols);
    expect(a.ok && a.value.value).toBe(24);
    expect(e.ok && e.value.value).toBe(3);
  });
  it("propriété inconnue : non prise en charge", () => {
    const r = computeProperty("boilingPoint", "H2O", symbols);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.unsupported).toBe(true);
  });
});
