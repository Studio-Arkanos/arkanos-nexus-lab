/**
 * Palette des éléments partagée par les vues 2D et 3D.
 *
 * Base : convention CPK/Jmol (H blanc, C gris, N bleu, O rouge, S jaune, P orange, halogènes verts…)
 * ajustée pour les fonds sombres de la charte Arkanos (teintes plus lumineuses, contraste ≥ 3:1 sur #0a101f).
 * La couleur n'est jamais le seul indicateur : les étiquettes, la légende et le survol donnent le symbole
 * et le nom français de l'élément.
 */
export const ELEMENT_COLORS: Record<string, string> = {
  H: "#eef6ff",
  He: "#c9f2ff",
  Li: "#d8a6ff",
  Be: "#b8ff6b",
  B: "#ffb6a8",
  C: "#8ea2bd",
  N: "#4f8fff",
  O: "#ff5d7a",
  F: "#9cff9c",
  Ne: "#b3f0ff",
  Na: "#b48bff",
  Mg: "#8ef0d0",
  Al: "#d1a3a3",
  Si: "#f0c88c",
  P: "#ffb454",
  S: "#ffe66d",
  Cl: "#5dffa0",
  Ar: "#9fd8ff",
  K: "#c7a4ff",
  Ca: "#8ef0d0",
  Fe: "#ff9f6b",
  Cu: "#ffa26b",
  Zn: "#a9b8c8",
  Br: "#d08a5a",
  I: "#c88cff",
};

/** Couleur par défaut pour un élément hors palette (gris-bleu neutre). */
export const DEFAULT_ELEMENT_COLOR = "#9fb0c8";

export function elementColor(symbol: string): string {
  return ELEMENT_COLORS[symbol] ?? DEFAULT_ELEMENT_COLOR;
}

/** Conversion « #rrggbb » → entier (format attendu par 3Dmol.js pour les cartes de couleurs). */
export function hexToInt(hex: string): number {
  const h = hex.replace("#", "");
  const n = Number.parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return Number.isFinite(n) ? n : 0x9fb0c8;
}

/** Carte élément → entier couleur, pour `colorscheme: { prop: "elem", map }` de 3Dmol.js. */
export function elementColorMap(symbols: Iterable<string>): Record<string, number> {
  const map: Record<string, number> = {};
  for (const s of symbols) map[s] = hexToInt(elementColor(s));
  return map;
}
