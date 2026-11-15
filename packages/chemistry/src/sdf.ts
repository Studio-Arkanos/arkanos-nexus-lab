/**
 * Analyseur et sérialiseur MOL/SDF V2000 (bloc de connectivité).
 * Lecture : premier enregistrement V2000 (atomes, coordonnées, liaisons, M  CHG).
 * Écriture : sérialiseur V2000 strict avec coordonnées et bloc M  CHG.
 */
import { fail, ok, type Result } from "@nexus-lab/domain";

export interface SdfAtom {
  index: number; // 1-based
  symbol: string;
  x: number;
  y: number;
  z: number;
  charge: number;
}

export interface SdfBond {
  a: number; // 1-based
  b: number; // 1-based
  order: number; // 1, 2, 3 ; 4 = aromatique (convention MOL)
}

export interface SdfMolecule {
  title: string;
  program: string;
  dimension: "2D" | "3D" | "unknown";
  atoms: SdfAtom[];
  bonds: SdfBond[];
  elementCounts: Record<string, number>;
  formalCharge: number;
}

export function parseSdf(text: string): Result<SdfMolecule> {
  if (!text || !text.trim()) return fail("Fichier vide.");
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length < 4) return fail("En-tête MOL incomplet (4 lignes attendues).");
  const title = (lines[0] ?? "").trim();
  const program = (lines[1] ?? "").trim();
  const countsLine = lines[3] ?? "";
  if (/V3000/i.test(countsLine)) return fail("Format V3000 non pris en charge par l'analyseur V2000.", true);

  const nAtoms = Number.parseInt(countsLine.slice(0, 3).trim(), 10);
  const nBonds = Number.parseInt(countsLine.slice(3, 6).trim(), 10);
  if (!Number.isFinite(nAtoms) || !Number.isFinite(nBonds) || nAtoms < 0 || nBonds < 0) {
    return fail("Ligne de comptage illisible.");
  }
  if (lines.length < 4 + nAtoms + nBonds) return fail("Fichier tronqué : blocs atomes/liaisons incomplets.");

  const dimension: SdfMolecule["dimension"] = /3D/.test(program) ? "3D" : /2D/.test(program) ? "2D" : "unknown";
  const atoms: SdfAtom[] = [];
  const elementCounts: Record<string, number> = {};
  for (let i = 0; i < nAtoms; i++) {
    const l = lines[4 + i] ?? "";
    const x = Number.parseFloat(l.slice(0, 10));
    const y = Number.parseFloat(l.slice(10, 20));
    const z = Number.parseFloat(l.slice(20, 30));
    const symbol = l.slice(31, 34).trim();
    const chargeCode = Number.parseInt(l.slice(36, 39).trim() || "0", 10);
    if (!symbol || !/^[A-Z][a-z]?$/.test(symbol)) return fail(`Symbole atomique invalide à la ligne ${5 + i}.`);
    if (![x, y, z].every(Number.isFinite)) return fail(`Coordonnées invalides à la ligne ${5 + i}.`);
    atoms.push({ index: i + 1, symbol, x, y, z, charge: molChargeCode(chargeCode) });
    elementCounts[symbol] = (elementCounts[symbol] ?? 0) + 1;
  }
  const bonds: SdfBond[] = [];
  for (let i = 0; i < nBonds; i++) {
    const l = lines[4 + nAtoms + i] ?? "";
    const a = Number.parseInt(l.slice(0, 3).trim(), 10);
    const b = Number.parseInt(l.slice(3, 6).trim(), 10);
    const order = Number.parseInt(l.slice(6, 9).trim(), 10);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 1 || b < 1 || a > nAtoms || b > nAtoms) {
      return fail(`Liaison invalide à la ligne ${5 + nAtoms + i} (indice hors domaine).`);
    }
    if (a === b) return fail(`Liaison d'un atome sur lui-même à la ligne ${5 + nAtoms + i}.`);
    bonds.push({ a, b, order: Number.isFinite(order) ? order : 1 });
  }

  for (let i = 4 + nAtoms + nBonds; i < lines.length; i++) {
    const l = lines[i] ?? "";
    if (l.startsWith("M  END")) break;
    if (l.startsWith("M  CHG")) {
      const parts = l.slice(6).trim().split(/\s+/).map(Number);
      const n = parts[0] ?? 0;
      for (let k = 0; k < n; k++) {
        const idx = parts[1 + 2 * k];
        const chg = parts[2 + 2 * k];
        if (idx !== undefined && chg !== undefined) {
          const atom = atoms[idx - 1];
          if (atom) atom.charge = chg;
        }
      }
    }
  }
  const formalCharge = atoms.reduce((s, a) => s + a.charge, 0);
  return ok({ title, program, dimension, atoms, bonds, elementCounts, formalCharge });
}

function molChargeCode(code: number): number {
  switch (code) {
    case 1:
      return 3;
    case 2:
      return 2;
    case 3:
      return 1;
    case 5:
      return -1;
    case 6:
      return -2;
    case 7:
      return -3;
    default:
      return 0;
  }
}

function chargeToMolCode(charge: number): number {
  switch (charge) {
    case 3:
      return 1;
    case 2:
      return 2;
    case 1:
      return 3;
    case -1:
      return 5;
    case -2:
      return 6;
    case -3:
      return 7;
    default:
      return 0;
  }
}

/**
 * Sérialise une liste d'atomes et de liaisons au format MOL V2000 standard.
 * Limite V2000 : ≤ 999 atomes et ≤ 999 liaisons.
 */
export function serializeSdfV2000(input: {
  title?: string;
  program?: string;
  dimension?: "2D" | "3D";
  atoms: ReadonlyArray<{ symbol: string; x: number; y: number; z?: number; charge?: number }>;
  bonds: ReadonlyArray<{ a: number; b: number; order: number }>;
}): string {
  const atoms = input.atoms;
  const bonds = input.bonds;
  if (atoms.length > 999 || bonds.length > 999) {
    throw new Error("Le format MOL V2000 est limité à 999 atomes et 999 liaisons.");
  }
  const title = (input.title ?? "NEXUS-LAB").replace(/[\r\n]/g, " ").slice(0, 80);
  const dim = input.dimension ?? "2D";
  const program = (input.program ?? `  NEXUSLAB  ${dim}`).replace(/[\r\n]/g, " ").slice(0, 80);
  const pad3 = (n: number) => String(n).padStart(3, " ");
  const fmtCoord = (n: number) => n.toFixed(4).padStart(10, " ");

  const lines: string[] = [
    title,
    program,
    "",
    `${pad3(atoms.length)}${pad3(bonds.length)}  0  0  0  0  0  0  0  0999 V2000`,
  ];

  const charges: Array<{ idx: number; chg: number }> = [];
  atoms.forEach((a, i) => {
    const sym = a.symbol.trim().padEnd(3, " ").slice(0, 3);
    const chg = Math.trunc(a.charge ?? 0);
    const code = chargeToMolCode(chg);
    if (chg !== 0) charges.push({ idx: i + 1, chg });
    lines.push(`${fmtCoord(a.x)}${fmtCoord(a.y)}${fmtCoord(a.z ?? 0)} ${sym} 0${pad3(code)}  0  0  0  0  0  0  0  0  0  0`);
  });

  for (const b of bonds) {
    lines.push(`${pad3(b.a)}${pad3(b.b)}${pad3(b.order)}  0  0  0  0`);
  }

  for (let i = 0; i < charges.length; i += 8) {
    const chunk = charges.slice(i, i + 8);
    const pairs = chunk.map((c) => `${String(c.idx).padStart(4, " ")}${String(c.chg).padStart(4, " ")}`).join("");
    lines.push(`M  CHG${pad3(chunk.length)}${pairs}`);
  }
  lines.push("M  END");
  return lines.join("\n") + "\n";
}

export function bondOrderSummary(mol: SdfMolecule): Record<number, number> {
  const out: Record<number, number> = {};
  for (const b of mol.bonds) out[b.order] = (out[b.order] ?? 0) + 1;
  return out;
}
