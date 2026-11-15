/**
 * Géométrie élémentaire sur une structure 3D analysée (`SdfMolecule`).
 *
 * Fonctions pures, sans dépendance au moteur de rendu : étendue de la molécule,
 * distances, angles, et paramètres de cadrage recommandés pour le visualiseur.
 * Toute mesure porte sur les coordonnées *affichées* (conformère ou géométrie construite) :
 * elle est donc « calculée » et ne vaut pas mesure expérimentale.
 */
import type { SdfAtom, SdfMolecule } from "./sdf";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Extent {
  min: Vec3;
  max: Vec3;
  center: Vec3;
  /** Longueur de la diagonale de la boîte englobante (Å). */
  diagonal: number;
  /** Rayon maximal depuis le centre (Å). */
  radius: number;
}

export function extentOf(atoms: readonly Pick<SdfAtom, "x" | "y" | "z">[]): Extent | null {
  if (atoms.length === 0) return null;
  const min = { x: Infinity, y: Infinity, z: Infinity };
  const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const a of atoms) {
    min.x = Math.min(min.x, a.x);
    min.y = Math.min(min.y, a.y);
    min.z = Math.min(min.z, a.z);
    max.x = Math.max(max.x, a.x);
    max.y = Math.max(max.y, a.y);
    max.z = Math.max(max.z, a.z);
  }
  const center = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
  let radius = 0;
  for (const a of atoms) radius = Math.max(radius, distance(a, center));
  return { min, max, center, diagonal: distance(min, max), radius };
}

export function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Angle (degrés) au sommet `b` entre les directions b→a et b→c ; `null` si un vecteur est nul. */
export function angleDeg(a: Vec3, b: Vec3, c: Vec3): number | null {
  const u = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  const v = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };
  const nu = Math.hypot(u.x, u.y, u.z);
  const nv = Math.hypot(v.x, v.y, v.z);
  if (nu === 0 || nv === 0) return null;
  const cos = Math.min(1, Math.max(-1, (u.x * v.x + u.y * v.y + u.z * v.z) / (nu * nv)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export type AtomPick = { index: number; symbol: string } & Vec3;

export type Measurement =
  | { kind: "distance"; atoms: [AtomPick, AtomPick]; value: number; unit: "Å" }
  | { kind: "angle"; atoms: [AtomPick, AtomPick, AtomPick]; value: number; unit: "°" };

/** Mesure déduite d'une sélection ordonnée de 2 (distance) ou 3 (angle, sommet = 2e atome) atomes. */
export function measure(picks: readonly AtomPick[]): Measurement | null {
  if (picks.length === 2) {
    const [a, b] = picks as [AtomPick, AtomPick];
    return { kind: "distance", atoms: [a, b], value: distance(a, b), unit: "Å" };
  }
  if (picks.length === 3) {
    const [a, b, c] = picks as [AtomPick, AtomPick, AtomPick];
    const v = angleDeg(a, b, c);
    return v === null ? null : { kind: "angle", atoms: [a, b, c], value: v, unit: "°" };
  }
  return null;
}

export function isDiatomic(mol: Pick<SdfMolecule, "atoms">): boolean {
  return mol.atoms.length === 2;
}

/** Longueurs de toutes les liaisons (Å) d'une structure 3D, dans l'ordre du fichier. */
export function bondLengths(mol: SdfMolecule): Array<{ a: SdfAtom; b: SdfAtom; order: number; length: number }> {
  const out: Array<{ a: SdfAtom; b: SdfAtom; order: number; length: number }> = [];
  for (const bond of mol.bonds) {
    const a = mol.atoms[bond.a - 1];
    const b = mol.atoms[bond.b - 1];
    if (a && b) out.push({ a, b, order: bond.order, length: distance(a, b) });
  }
  return out;
}

/** Aération (Å) ajoutée autour de la structure (sphères comprises) dans le cadre. */
export const FRAMING_PADDING_A = 0.6;
/** Distance minimale de cadrage de 3Dmol.js (`minimumZoomToDistance`, valeur par défaut). */
export const THREEDMOL_MIN_FIT_A = 5;

/**
 * Facteur de zoom à appliquer après `zoomTo()` pour que la structure remplisse le cadre.
 *
 * `zoomTo()` de 3Dmol.js place la caméra pour que la demi-hauteur visible vaille
 * max(5 Å, rayon de la structure) — rayon calculé sur les centres atomiques, sans les sphères.
 * L'eau (rayon ≈ 0,8 Å) ou H₂ (0,37 Å) restent donc minuscules, et une maille en « espace rempli »
 * déborde du cadre. On vise une demi-hauteur égale au rayon de la structure, plus le plus grand rayon
 * de sphère affiché, plus une aération fixe. Le facteur est borné pour éviter les cadrages absurdes.
 *
 * @param extent étendue des centres atomiques
 * @param maxAtomRadius_A plus grand rayon de sphère rendu dans le style courant (0 pour un rendu filaire)
 */
export function framing(extent: Extent | null, maxAtomRadius_A = 0): { zoomFactor: number } {
  if (!extent) return { zoomFactor: 1 };
  const after = Math.max(THREEDMOL_MIN_FIT_A, extent.radius);
  const target = extent.radius + Math.max(0, maxAtomRadius_A) + FRAMING_PADDING_A;
  return { zoomFactor: Number(Math.min(6, Math.max(0.25, after / target)).toFixed(3)) };
}
