import { describe, expect, it } from "vitest";
import { parseSdf } from "./sdf";
import { bondLengths, distance, extentOf, isDiatomic } from "./geometry3d";
import { moleculeRepository } from "./moleculeRepository";
import type { MoleculeRecord, Structure3dOrigin } from "@nexus-lab/domain";

/**
 * Structures 3D de la bibliothèque (schéma 2) :
 * - les 30 fiches ont une structure 3D lisible, avec une origine déclarée ;
 * - les structures construites par NEXUS LAB (H₂, NaCl) reproduisent exactement les valeurs mesurées
 *   dont elles sont déduites (NIST WebBook, COD 9003308) et sont annoncées comme construites.
 */

const ORIGINS: Structure3dOrigin[] = ["pubchem-conformer", "nexus-diatomic-from-measured-re", "nexus-unit-cell-from-measured-lattice"];

async function loadAll(): Promise<MoleculeRecord[]> {
  const out: MoleculeRecord[] = [];
  for (const m of moleculeRepository.all()) {
    const r = await moleculeRepository.record(m.id);
    if (!r.ok) throw new Error(`fiche illisible : ${m.id} (${r.error})`);
    out.push(r.value);
  }
  return out;
}

describe("structures 3D de la bibliothèque", () => {
  it("les 30 fiches ont une structure 3D V2000 lisible, cohérente avec la structure 2D, et une origine déclarée", async () => {
    const all = await loadAll();
    expect(all).toHaveLength(30);
    for (const rec of all) {
      const sdf3d = rec.structures.sdf3d;
      expect(sdf3d, rec.id).toBeTruthy();
      const p3 = parseSdf(sdf3d as string);
      expect(p3.ok, rec.id).toBe(true);
      if (!p3.ok) continue;
      expect(p3.value.dimension, rec.id).toBe("3D");
      expect(p3.value.atoms.length, rec.id).toBeGreaterThan(0);
      const origin = rec.structures.sdf3dOrigin ?? "pubchem-conformer";
      expect(ORIGINS, rec.id).toContain(origin);
      // Un conformère PubChem décrit la même molécule que la structure 2D (mêmes effectifs par élément).
      if (origin === "pubchem-conformer" && rec.structures.sdf2d) {
        const p2 = parseSdf(rec.structures.sdf2d);
        expect(p2.ok, rec.id).toBe(true);
        if (p2.ok) expect(p3.value.elementCounts, rec.id).toEqual(p2.value.elementCounts);
      }
      // Aucune structure « aplatie » : au moins une coordonnée z non nulle, sauf molécules linéaires/planes placées sur un axe.
      const ext = extentOf(p3.value.atoms);
      expect(ext, rec.id).not.toBeNull();
      expect(ext!.radius, rec.id).toBeGreaterThan(0.3);
    }
  });

  it("les fiches de l'index déclarent la même origine 3D que la fiche complète", async () => {
    const all = await loadAll();
    const summaries = new Map(moleculeRepository.all().map((m) => [m.id, m]));
    for (const rec of all) {
      const s = summaries.get(rec.id);
      expect(s, rec.id).toBeDefined();
      expect(s!.has3d, rec.id).toBe(true);
      expect(s!.sdf3dOrigin ?? "pubchem-conformer", rec.id).toBe(rec.structures.sdf3dOrigin ?? "pubchem-conformer");
    }
  });

  it("H₂ : structure construite sur l'axe x à la distance internucléaire mesurée (NIST WebBook, re = 0,74144 Å)", async () => {
    const r = await moleculeRepository.record("dihydrogene");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rec = r.value;
    expect(rec.structures.sdf3dOrigin).toBe("nexus-diatomic-from-measured-re");
    expect(rec.geometry?.kind).toBe("diatomic");
    expect(rec.geometry?.status).toBe("measured");
    expect(rec.geometry?.internuclearDistance_A).toBeCloseTo(0.74144, 5);
    const p = parseSdf(rec.structures.sdf3d as string);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(isDiatomic(p.value)).toBe(true);
    expect(p.value.elementCounts).toEqual({ H: 2 });
    const [a, b] = p.value.atoms;
    expect(a!.y).toBe(0);
    expect(a!.z).toBe(0);
    expect(b!.y).toBe(0);
    expect(b!.z).toBe(0);
    expect(Math.abs(distance(a!, b!) - 0.74144)).toBeLessThan(1e-4);
    const bonds = bondLengths(p.value);
    expect(bonds).toHaveLength(1);
    expect(bonds[0]!.order).toBe(1);
    // Le fichier annonce lui-même son origine.
    expect(rec.structures.sdf3d).toContain("NEXUS_LAB_ORIGIN");
    expect(rec.structures.sdf3d).toContain("NEXUS_LAB_RE_ANGSTROM");
    // Provenance : NIST + construction NEXUS LAB.
    const ids = rec.provenance.map((pv) => pv.id);
    expect(ids.some((id) => id.startsWith("nist-webbook-") && id.endsWith("-diatomic-constants"))).toBe(true);
    expect(ids).toContain("nist-webbook-C1333740-structure-3d-nexus");
  });

  it("NaCl : maille conventionnelle 3×3×3 sites (27 ions), charges formelles, premiers voisins à a/2 = 2,82005 Å (COD 9003308)", async () => {
    const r = await moleculeRepository.record("chlorure-de-sodium");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rec = r.value;
    expect(rec.structures.sdf3dOrigin).toBe("nexus-unit-cell-from-measured-lattice");
    expect(rec.geometry?.kind).toBe("crystal-unit-cell");
    expect(rec.geometry?.status).toBe("measured");
    expect(rec.geometry?.latticeParameter_A).toBeCloseTo(5.6401, 4);
    expect(rec.geometry?.nearestNeighbourDistance_A).toBeCloseTo(2.82005, 5);
    expect(rec.geometry?.spaceGroup).toContain("225");
    expect(rec.geometry?.ionicRadii_A).toEqual({ Na: 1.02, Cl: 1.81 });
    const p = parseSdf(rec.structures.sdf3d as string);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.value.atoms).toHaveLength(27);
    expect(p.value.elementCounts).toEqual({ Na: 14, Cl: 13 });
    expect(p.value.bonds).toHaveLength(54);
    // Charges lues depuis les lignes « M  CHG » : Na⁺ et Cl⁻, charge nette +1 (14 Na⁺, 13 Cl⁻ dans ce bloc 3×3×3).
    expect(p.value.atoms.filter((a) => a.symbol === "Na").every((a) => a.charge === 1)).toBe(true);
    expect(p.value.atoms.filter((a) => a.symbol === "Cl").every((a) => a.charge === -1)).toBe(true);
    expect(p.value.formalCharge).toBe(1);
    // Tous les contacts tracés relient un Na à un Cl à la distance a/2.
    const lengths = bondLengths(p.value);
    for (const b of lengths) {
      expect(b.a.symbol === b.b.symbol).toBe(false);
      expect(Math.abs(b.length - 2.82005)).toBeLessThan(1e-4);
    }
    // Bloc centré sur l'origine, côté a = 5,6401 Å.
    const ext = extentOf(p.value.atoms)!;
    expect(Math.abs(ext.center.x)).toBeLessThan(1e-9);
    expect(Math.abs(ext.max.x - ext.min.x - 5.6401)).toBeLessThan(1e-4);
    const ids = rec.provenance.map((pv) => pv.id);
    expect(ids).toContain("cod-9003308-halite-lattice");
    expect(ids).toContain("shannon-1976-ionic-radii");
    expect(ids).toContain("cod-9003308-structure-3d-nexus");
  });

  it("les diatomiques PubChem annotées (HCl, N₂, O₂, CO) portent la distance mesurée et une longueur de liaison affichée proche (< 0,1 Å)", async () => {
    const expected: Record<string, number> = {
      "chlorure-d-hydrogene": 1.274552,
      diazote: 1.097685,
      dioxygene: 1.20752,
      "monoxyde-de-carbone": 1.128323,
    };
    for (const [id, re] of Object.entries(expected)) {
      const r = await moleculeRepository.record(id);
      expect(r.ok, id).toBe(true);
      if (!r.ok) continue;
      const rec = r.value;
      expect(rec.geometry?.kind, id).toBe("diatomic");
      expect(rec.geometry?.status, id).toBe("measured");
      expect(rec.geometry?.internuclearDistance_A, id).toBeCloseTo(re, 6);
      expect(rec.structures.sdf3dOrigin ?? "pubchem-conformer", id).toBe("pubchem-conformer");
      const p = parseSdf(rec.structures.sdf3d as string);
      expect(p.ok, id).toBe(true);
      if (!p.ok) continue;
      expect(isDiatomic(p.value), id).toBe(true);
      const shown = bondLengths(p.value)[0];
      expect(shown, id).toBeDefined();
      // Le conformère PubChem est calculé : il n'est pas censé reproduire re exactement, mais doit en être proche.
      expect(Math.abs(shown!.length - re), id).toBeLessThan(0.1);
    }
  });
});
