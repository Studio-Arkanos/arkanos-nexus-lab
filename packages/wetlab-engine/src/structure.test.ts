/**
 * Tests du module « structure connectée » : formules recalculées par valence, groupes
 * fonctionnels détectés par motifs topologiques, cycles et erreurs de valence.
 */
import { describe, expect, it } from "vitest";
import {
  STRUCTURE_TEMPLATES,
  analyzeStructure,
  cycleCount,
  detectFunctionalGroups,
  findStructureTemplate,
  graphComposition,
  graphFormula,
  implicitHydrogens,
  nextAtomId,
  normalizeGraph,
} from "./structure";

const WEIGHTS: Record<string, number> = {
  H: 1.008,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  S: 32.06,
  Cl: 35.45,
};

describe("structure connectée", () => {
  it("recalcule la formule à partir de la connectivité (hydrogènes implicites par valence)", () => {
    const ethanol = findStructureTemplate("ethanol")!;
    expect(graphFormula(ethanol.graph)).toBe("C2H6O");
    expect(graphComposition(ethanol.graph).H).toBe(6);

    const benzene = findStructureTemplate("benzene")!;
    expect(graphFormula(benzene.graph)).toBe("C6H6");
    // Cycle à doubles liaisons alternées : 1 H par carbone.
    expect(implicitHydrogens(benzene.graph, 1)).toBe(1);
    expect(cycleCount(benzene.graph)).toBe(1);

    const water = findStructureTemplate("eau")!;
    expect(graphFormula(water.graph)).toBe("H2O");
    expect(implicitHydrogens(water.graph, 1)).toBe(0); // l'oxygène est saturé par deux H explicites
  });

  it("détecte les groupes fonctionnels par motifs topologiques", () => {
    const acetic = findStructureTemplate("acide-acetique")!;
    const groups = detectFunctionalGroups(acetic.graph).map((g) => g.id);
    expect(groups).toContain("carboxyle");

    const glycine = findStructureTemplate("glycine")!;
    const gGroups = detectFunctionalGroups(glycine.graph).map((g) => g.id);
    expect(gGroups).toContain("carboxyle");
    expect(gGroups).toContain("amine-primaire");

    const benzene = findStructureTemplate("benzene")!;
    expect(detectFunctionalGroups(benzene.graph).map((g) => g.id)).toContain("aromatique");

    const cyclohexane = findStructureTemplate("cyclohexane")!;
    const cy = detectFunctionalGroups(cyclohexane.graph).map((g) => g.id);
    expect(cy).toContain("cycle");
    expect(cy).not.toContain("aromatique");

    const paracetamol = findStructureTemplate("paracetamol")!;
    const p = detectFunctionalGroups(paracetamol.graph).map((g) => g.id);
    expect(p).toContain("amide");
    expect(p).toContain("hydroxyle");
  });

  it("retrouve les formules des médicaments de référence du catalogue", () => {
    const expected: Array<[string, string]> = [
      ["aspirine", "C9H8O4"],
      ["paracetamol", "C8H9NO2"],
      ["ibuprofene", "C13H18O2"],
      ["cafeine", "C8H10N4O2"],
      ["glucose", "C6H12O6"],
      ["glycine", "C2H5NO2"],
    ];
    for (const [id, formula] of expected) {
      const tpl = findStructureTemplate(id);
      expect(tpl, id).not.toBeNull();
      expect(graphFormula(tpl!.graph), id).toBe(formula);
    }
  });

  it("signale un dépassement de valence sans corriger la structure", () => {
    const overValent = {
      atoms: [
        { id: 1, symbol: "C", x: 0, y: 0 },
        { id: 2, symbol: "O", x: 1, y: 0 },
        { id: 3, symbol: "O", x: 2, y: 0 },
        { id: 4, symbol: "N", x: 3, y: 0 },
        { id: 5, symbol: "N", x: 4, y: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 as const },
        { a: 1, b: 3, order: 1 as const },
        { a: 1, b: 4, order: 1 as const },
        { a: 1, b: 5, order: 1 as const },
        { a: 2, b: 3, order: 1 as const },
      ],
    };
    const analysis = analyzeStructure(overValent, WEIGHTS);
    // Le carbone 1 cumule 4 liaisons simples : cohérent avec sa valence tétravalente.
    expect(analysis.warningsFr.join(" ")).not.toMatch(/dépassent leur valence/);
    expect(analysis.atomsHeavy).toBe(5);

    // Un cinquième voisin sur ce carbone dépasse sa valence : le modèle le signale, sans corriger.
    const broken = analyzeStructure(
      {
        atoms: [...overValent.atoms, { id: 6, symbol: "C", x: 5, y: 0 }],
        bonds: [...overValent.bonds, { a: 1, b: 6, order: 1 as const }],
      },
      WEIGHTS,
    );
    expect(broken.valenceErrors.length).toBeGreaterThan(0);
    expect(broken.warningsFr.join(" ")).toMatch(/valence/);
  });

  it("nettoie un graphe invalide (liaisons orphelines, doublons, atomes hors bornes)", () => {
    const dirty = {
      atoms: [
        { id: 1, symbol: "C", x: 0, y: 0 },
        { id: 1, symbol: "C", x: 1, y: 1 },
        { id: 2, symbol: "O", x: Number.NaN, y: 2 },
        { id: 3, symbol: "TOOLONG", x: 0, y: 0 },
      ],
      bonds: [
        { a: 1, b: 2, order: 1 as const },
        { a: 1, b: 2, order: 2 as const },
        { a: 1, b: 99, order: 1 as const },
        { a: 4, b: 4, order: 1 as const },
      ],
    };
    const { graph } = normalizeGraph(dirty);
    expect(graph.atoms.map((a) => a.id)).toEqual([1, 2]);
    expect(graph.bonds.length).toBe(1); // doublon de paire supprimé, liaison orpheline écartée
    expect(graph.atoms[1]!.x).toBe(0);
  });

  it("fournit des identifiants d'atomes uniques et croissants", () => {
    const g = findStructureTemplate("acide-acetique")!.graph;
    const a = nextAtomId(g);
    const b = nextAtomId({ atoms: [...g.atoms, { id: a, symbol: "C", x: 0, y: 0 }], bonds: g.bonds });
    expect(b).toBeGreaterThan(a);
  });

  it("expose un catalogue sourcé et borné", () => {
    expect(STRUCTURE_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    for (const tpl of STRUCTURE_TEMPLATES) {
      expect(tpl.noteFr.length).toBeGreaterThan(10);
      expect(tpl.graph.atoms.length).toBeGreaterThan(0);
      // Aucune donnée de dose (mg, g, mL) ne doit figurer dans le catalogue de structures.
      expect(tpl.noteFr).not.toMatch(/\d+\s?(mg|µg|mL|g\/jour)\b/);
    }
  });
});
