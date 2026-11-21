/**
 * Pont vers la verrerie réelle : génération d'un fichier MOL V2000 à partir du motif
 * pédagogique, afin de l'ouvrir dans Molecule Studio (RDKit) pour l'analyse L2.
 *
 * Important : les coordonnées exportées proviennent du schéma (motif de famille ou composé
 * connu). Aucune géométrie 3D n'est calculée et le fichier est explicitement marqué comme
 * schéma dans son en-tête.
 */
import { hillFormula } from "./moleculeBuilder";
import type { MiniStructure } from "./moleculeBuilder";
import type { LabMoleculeDraft } from "./types";

/** Valences usuelles utilisées pour compléter les hydrogènes implicites du schéma. */
const VALENCE: Readonly<Record<string, number>> = {
  H: 1,
  C: 4,
  N: 3,
  O: 2,
  S: 2,
  P: 3,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
  Na: 1,
  K: 1,
  Ca: 2,
  Mg: 2,
  Cu: 2,
  Fe: 2,
  Zn: 2,
};

export interface MolBuildResult {
  molfile: string;
  atomCount: number;
  bondCount: number;
  /** Hydrogènes ajoutés pour respecter la valence du schéma. */
  implicitHydrogens: number;
  warningsFr: string[];
}

/**
 * Construit un MOL V2000 à partir du motif (`MiniStructure`) et de la composition cible.
 * Les atomes lourds du motif sont conservés ; les hydrogènes manquants sont ajoutés à la suite
 * (coordonnées décalées) pour respecter la valence, sans créer de cycle ni de stéréochimie.
 */
export function structureToMolfile(structure: MiniStructure, draft: LabMoleculeDraft): MolBuildResult {
  const warningsFr: string[] = [];
  const heavyTarget = Object.entries(draft.composition).filter(([s]) => s !== "H");
  const heavyInSchematic = structure.atoms.filter((a) => a.symbol !== "H").length;
  const heavyWanted = heavyTarget.reduce((sum, [, n]) => sum + n, 0);
  if (heavyWanted > heavyInSchematic) {
    warningsFr.push(
      `Le motif ne représente que ${heavyInSchematic} atome(s) lourd(s) sur ${heavyWanted} : le fichier MOL exporté est un schéma partiel, à compléter dans Molecule Studio.`,
    );
  }

  const atoms: Array<{ symbol: string; x: number; y: number }> = structure.atoms.map((a) => ({
    symbol: a.symbol,
    x: Math.round(a.x * 1000) / 1000,
    y: Math.round(a.y * 1000) / 1000,
  }));
  const bonds: Array<{ a: number; b: number; order: number }> = structure.bonds.map((b) => ({ a: b.a, b: b.b, order: b.order }));

  // Hydrogènes explicites restants : complète la valence de chaque atome lourd du motif.
  let implicitHydrogens = 0;
  const hNeeded: Array<{ index: number; count: number }> = [];
  const degree = new Map<number, number>();
  for (const b of bonds) {
    degree.set(b.a, (degree.get(b.a) ?? 0) + b.order);
    degree.set(b.b, (degree.get(b.b) ?? 0) + b.order);
  }
  atoms.forEach((atom, i) => {
    const idx = i + 1;
    if (atom.symbol === "H") return;
    const max = VALENCE[atom.symbol];
    if (!max) return;
    const used = degree.get(idx) ?? 0;
    const missing = max - used;
    if (missing > 0) hNeeded.push({ index: idx, count: missing });
  });
  const targetH = draft.composition.H ?? 0;
  const hInSchematic = atoms.filter((a) => a.symbol === "H").length;
  const hToAdd = Math.min(targetH - hInSchematic, hNeeded.reduce((s, h) => s + h.count, 0));
  let added = 0;
  for (const h of hNeeded) {
    for (let k = 0; k < h.count && added < hToAdd; k++) {
      const anchor = atoms[h.index - 1]!;
      atoms.push({ symbol: "H", x: Math.round((anchor.x + 0.7 + k * 0.3) * 1000) / 1000, y: Math.round((anchor.y - 0.7) * 1000) / 1000 });
      bonds.push({ a: h.index, b: atoms.length, order: 1 });
      added++;
      implicitHydrogens++;
    }
  }
  if (targetH > hInSchematic + added) {
    warningsFr.push(
      `Hydrogènes non représentés dans le schéma : ${targetH - hInSchematic - added} (la formule cible reste ${draft.formula}).`,
    );
  }

  const lines: string[] = [];
  lines.push(draft.proposedNameFr || draft.compoundCode);
  lines.push("  NEXUS LAB  |  schema pedagogique du Labo de chimie  |  aucune geometrie calculee");
  lines.push("");
  lines.push(`${String(atoms.length).padStart(3)}${String(bonds.length).padStart(3)}  0  0  0  0  0  0  0  0999 V2000`);
  for (const a of atoms) {
    lines.push(
      `${a.x.toFixed(4).padStart(10)}${a.y.toFixed(4).padStart(10)}${"0.0000".padStart(10)} ${a.symbol.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`,
    );
  }
  for (const b of bonds) {
    lines.push(`${String(b.a).padStart(3)}${String(b.b).padStart(3)}${String(b.order).padStart(3)}  0  0  0  0`);
  }
  lines.push("M  END");
  return { molfile: lines.join("\n"), atomCount: atoms.length, bondCount: bonds.length, implicitHydrogens, warningsFr };
}

/** Raccourci : fichier MOL prêt à télécharger, avec formule cible rappelée en en-tête. */
export function moleculeMolFile(structure: MiniStructure, draft: LabMoleculeDraft): string {
  const result = structureToMolfile(structure, draft);
  return `${result.molfile}\n`;
}

export { hillFormula };
