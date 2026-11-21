/**
 * Modèle acido-basique du laboratoire virtuel.
 *
 * Principe : le pH est obtenu par **électroneutralité exacte** en [H₃O⁺] = x.
 * Pour chaque couple acide faible de concentration totale Ca et de constante Ka :
 *   [A⁻] = Ca · Ka / (Ka + x)      [HA] = Ca · x / (Ka + x)
 * Pour chaque base faible de concentration totale Cb (acide conjugué BH⁺ de pKa′) :
 *   [BH⁺] = Cb · x / (Ka′ + x)     [B] = Cb · Ka′ / (Ka′ + x)
 *
 * L'équation scalaire
 *   f(x) = x + [BH⁺] − Kw/x − [A⁻] + (cations spectateurs) − (anions spectateurs) = 0
 * est strictement croissante en x : elle est résolue par bissection (jusqu'à 80 itérations),
 * soit une précision très supérieure à 0,001 unité de pH, sans dépendance externe.
 *
 * Ce formalisme reproduit correctement :
 * - un acide fort (pKa très négatif → dissociation complète) ;
 * - une base forte (pKa du conjugué = 14 → [BH⁺] ≈ Cb) ;
 * - un tampon partiel (acide partiellement neutralisé : HA et A⁻ coexistent) ;
 * - l'équivalence d'un titrage (saut de pH).
 *
 * Limites affichées dans l'interface : activité = concentration (coefficients d'activité
 * négligés), volumes additifs, température fixée à 25 °C, aucune réaction secondaire.
 * Les acides forts (pKa < −1) et les bases fortes (pKa du conjugué > 13,5) sont traités comme
 * totalement dissociés : leur ion conjugué est compté parmi les ions spectateurs.
 */
import type { LabSpeciesSpec } from "./types";

/** Produit ionique de l'eau à 25 °C. */
export const KW = 1e-14;

export interface AcidBaseTerm {
  id: string;
  /** Quantité de matière totale du couple (mol). */
  mol: number;
  /** pKa du couple : pour un acide, celui de HA/A⁻ ; pour une base, celui de BH⁺/B. */
  pka: number;
}

export interface PhInput {
  /** Volume total du mélange (L). */
  volumeL: number;
  acidsMol: AcidBaseTerm[];
  basesMol: AcidBaseTerm[];
  /** Charges positives permanentes (Na⁺, Ca²⁺, Cu²⁺, Fe²⁺…), en mol d'équivalents. */
  spectatorCationsMol: number;
  /** Charges négatives permanentes (Cl⁻, NO₃⁻, SO₄²⁻…), en mol d'équivalents. */
  spectatorAnionsMol: number;
}

export interface PhResult {
  ph: number;
  hydroniumMol: number;
  hydroxideMol: number;
  ok: boolean;
}

export function computePh(input: PhInput): PhResult {
  const volumeL = input.volumeL > 0 ? input.volumeL : 0;
  if (volumeL <= 0) {
    return { ph: 7, hydroniumMol: Math.sqrt(KW) * volumeL, hydroxideMol: Math.sqrt(KW) * volumeL, ok: false };
  }
  // Convention « électrolyte fort » : un acide de pKa < -1 est totalement dissocié (son anion est
  // déjà compté dans les anions spectateurs) et une base de pKa > 13,5 est totalement protonée
  // (son cation est déjà compté dans les cations spectateurs). Ces espèces ne participent donc
  // pas à l'équilibre, ce qui évite tout double comptage de charge.
  const acids = input.acidsMol
    .filter((a) => a.mol > 1e-15 && a.pka >= -1)
    .map((a) => ({ ca: a.mol / volumeL, ka: Math.pow(10, -clampPka(a.pka)) }));
  const bases = input.basesMol
    .filter((b) => b.mol > 1e-15 && b.pka <= 13.5)
    .map((b) => ({ cb: b.mol / volumeL, ka: Math.pow(10, -clampPka(b.pka)) }));
  const cations = Math.max(0, input.spectatorCationsMol) / volumeL;
  const anions = Math.max(0, input.spectatorAnionsMol) / volumeL;

  const charge = (x: number): number => {
    let q = x + cations - KW / x - anions;
    for (const a of acids) q -= a.ca * (a.ka / (a.ka + x));
    for (const b of bases) q += b.cb * (x / (b.ka + x));
    return q;
  };

  let lo = 1e-16;
  let hi = 1;
  let flo = charge(lo);
  const fhi = charge(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi) || flo * fhi > 0) {
    // Mélange hors modèle (charge nette non nulle) : on signale l'échec, jamais une valeur inventée.
    return { ph: 7, hydroniumMol: Math.sqrt(KW) * volumeL, hydroxideMol: Math.sqrt(KW) * volumeL, ok: false };
  }
  let x = Math.sqrt(KW);
  for (let i = 0; i < 80; i++) {
    x = Math.sqrt(lo * hi);
    const fx = charge(x);
    if (fx === 0) break;
    if (fx * flo < 0) {
      hi = x;
    } else {
      lo = x;
      flo = fx;
    }
  }
  const ph = -Math.log10(x);
  return {
    ph: Math.round(clampPh(ph) * 100) / 100,
    hydroniumMol: x * volumeL,
    hydroxideMol: (KW / x) * volumeL,
    ok: Number.isFinite(ph),
  };
}

function clampPka(pka: number): number {
  if (!Number.isFinite(pka)) return 7;
  return Math.min(16, Math.max(-8, pka));
}

function clampPh(ph: number): number {
  if (!Number.isFinite(ph)) return 7;
  return Math.min(16, Math.max(-1, ph));
}

/** Fraction dissociée d'un acide faible à un pH donné (Henderson-Hasselbalch). */
export function dissociatedFraction(ph: number, pka: number): number {
  const ka = Math.pow(10, -pka);
  const h = Math.pow(10, -ph);
  return ka / (ka + h);
}

export interface IndicatorZone {
  range: [number, number];
  acidColor: string;
  midColor: string;
  baseColor: string;
}

/**
 * Couleur d'un indicateur coloré pour un pH donné.
 * Sous la zone de virage : forme acide ; au-dessus : forme basique ; entre les deux :
 * interpolation linéaire (modèle de teinte pédagogique, pas un spectre mesuré).
 */
export function indicatorColor(ph: number, def: IndicatorZone): { hex: string; labelFr: string } {
  const [lo, hi] = def.range;
  if (ph <= lo) return { hex: def.acidColor, labelFr: "forme acide" };
  if (ph >= hi) return { hex: def.baseColor, labelFr: "forme basique" };
  const t = (ph - lo) / (hi - lo);
  const hex =
    t < 0.5 ? mixHex(def.acidColor, def.midColor, t * 2) : mixHex(def.midColor, def.baseColor, (t - 0.5) * 2);
  return { hex, labelFr: t < 0.5 ? "zone de virage (acide dominant)" : "zone de virage (basique dominant)" };
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const expand = (c: string) => parseInt(c.length === 2 ? c : c + c, 16);
  return [expand(h.slice(0, 2)), expand(h.slice(2, 4)), expand(h.slice(4, 6))];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = Math.min(1, Math.max(0, t));
  return rgbToHex(
    ca[0] + (cb[0] - ca[0]) * k,
    ca[1] + (cb[1] - ca[1]) * k,
    ca[2] + (cb[2] - ca[2]) * k,
  );
}

/** Mélange additif de couleurs pondéré (perception simplifiée, transparent sur le blanc). */
export function blendHex(entries: Array<{ hex: string; weight: number }>): string {
  const total = entries.reduce((s, e) => s + Math.max(0, e.weight), 0);
  if (total <= 0) return "#bde9ff";
  let r = 0;
  let g = 0;
  let b = 0;
  for (const e of entries) {
    const [er, eg, eb] = hexToRgb(e.hex);
    const w = Math.max(0, e.weight) / total;
    r += er * w;
    g += eg * w;
    b += eb * w;
  }
  return rgbToHex(r, g, b);
}

export function speciesIsAcid(s: LabSpeciesSpec): boolean {
  return s.pkaKind === "acid" && typeof s.pka === "number";
}

export function speciesIsBase(s: LabSpeciesSpec): boolean {
  return s.pkaKind === "base" && typeof s.pka === "number";
}
