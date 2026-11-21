import { describe, expect, it } from "vitest";
import { buildMolecule, moleculeMolFile, moleculeSchematic, structureToMolfile } from "./index";

const W: Record<string, number> = { H: 1.008, C: 12.011, O: 15.999, N: 14.007, Na: 22.99, Cl: 35.45 };

describe("@nexus-lab/wetlab-engine — export MOL V2000 du schéma", () => {
  it("produit un bloc MOL V2000 valide pour l'eau (en-tête, comptes, M  END)", () => {
    const draft = buildMolecule({ atoms: { H: 2, O: 1 }, atomicWeights: W });
    const structure = moleculeSchematic(draft.composition, draft.families[0]?.familyId);
    const res = structureToMolfile(structure, draft);
    const lines = res.molfile.split("\n");
    expect(lines[0]).toBe(draft.proposedNameFr);
    expect(lines[1]).toContain("NEXUS LAB");
    expect(lines[3]).toMatch(/^\s*\d+\s*\d+\s+0\s+0\s+0\s+0\s+0\s+0\s+0\s+0999 V2000$/);
    expect(res.molfile.trimEnd().endsWith("M  END")).toBe(true);
    // Le motif de l'eau comporte déjà ses deux hydrogènes : aucun hydrogène implicite ajouté.
    expect(res.atomCount).toBe(3);
    expect(res.bondCount).toBe(2);
    expect(res.implicitHydrogens).toBe(0);
  });

  it("ajoute les hydrogènes implicites mais borne le total à la formule cible", () => {
    const draft = buildMolecule({ atoms: { C: 2, H: 6, O: 1 }, atomicWeights: W });
    const structure = moleculeSchematic(draft.composition, "alcools");
    const res = structureToMolfile(structure, draft);
    const hCount = res.molfile
      .split("\n")
      .slice(4, 4 + res.atomCount)
      .filter((l) => l.slice(31, 34).trim() === "H").length;
    expect(hCount).toBeLessThanOrEqual(6);
    expect(res.warningsFr.some((w) => /schéma partiel|Hydrogènes/i.test(w))).toBe(false);
  });

  it("signale un schéma partiel quand la composition dépasse le motif", () => {
    const draft = buildMolecule({ atoms: { C: 12, H: 22, O: 11 }, atomicWeights: W });
    const structure = moleculeSchematic(draft.composition, "alcools");
    const res = structureToMolfile(structure, draft);
    expect(res.warningsFr.some((w) => /schéma partiel/i.test(w))).toBe(true);
    expect(moleculeMolFile(structure, draft).endsWith("\n")).toBe(true);
  });
});
