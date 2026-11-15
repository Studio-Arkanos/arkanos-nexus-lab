/**
 * ElementRepository — accès aux 118 éléments embarqués (scientific-data/periodic-table/elements.json).
 *
 * Entrées : aucune (jeu de données local, disponible hors ligne).
 * Sorties : ChemicalElement typés ; null si absent.
 * Erreurs : aucune à l'exécution (validation au moment de la génération du jeu).
 * Version du jeu : `dataset.retrievedAt` (date de récupération PubChem).
 */
import dataset from "@data/periodic-table/elements.json";
import type { ChemicalElement, ElementDataset } from "@nexus-lab/domain";

const data = dataset as unknown as ElementDataset;

const byZ = new Map<number, ChemicalElement>();
const bySymbol = new Map<string, ChemicalElement>();
for (const el of data.elements) {
  byZ.set(el.atomicNumber, el);
  bySymbol.set(el.symbol, el);
}

export const CATEGORY_ORDER = [
  "Alkali metal",
  "Alkaline earth metal",
  "Transition metal",
  "Post-transition metal",
  "Metalloid",
  "Nonmetal",
  "Halogen",
  "Noble gas",
  "Lanthanide",
  "Actinide",
] as const;

export const CATEGORY_CSS: Record<string, string> = {
  Nonmetal: "nonmetal",
  "Noble gas": "noble-gas",
  "Alkali metal": "alkali",
  "Alkaline earth metal": "alkaline-earth",
  Metalloid: "metalloid",
  Halogen: "halogen",
  "Post-transition metal": "post-transition",
  "Transition metal": "transition",
  Lanthanide: "lanthanide",
  Actinide: "actinide",
};

export const elementRepository = {
  dataset: data,
  all(): ChemicalElement[] {
    return data.elements;
  },
  byAtomicNumber(z: number): ChemicalElement | null {
    return byZ.get(z) ?? null;
  },
  bySymbol(symbol: string): ChemicalElement | null {
    return bySymbol.get(symbol) ?? null;
  },
  symbolMap(): Map<string, ChemicalElement> {
    return bySymbol;
  },
  /** Recherche insensible à la casse/accents : nom FR, nom EN, symbole, numéro. */
  search(query: string): ChemicalElement[] {
    const q = normalize(query);
    if (!q) return data.elements;
    const asNumber = Number(q);
    if (Number.isInteger(asNumber) && asNumber >= 1 && asNumber <= 118) {
      const el = byZ.get(asNumber);
      return el ? [el] : [];
    }
    const exactSymbol = data.elements.filter((e) => normalize(e.symbol) === q);
    const rest = data.elements.filter(
      (e) =>
        normalize(e.symbol) !== q &&
        (normalize(e.nameFr).includes(q) || normalize(e.name).includes(q) || normalize(e.symbol).startsWith(q)),
    );
    return [...exactSymbol, ...rest];
  },
};

export interface ElementFilters {
  category?: string | null;
  state?: "Solid" | "Liquid" | "Gas" | null;
  period?: number | null;
  group?: number | null;
  block?: "s" | "p" | "d" | "f" | null;
}

export function applyFilters(list: ChemicalElement[], f: ElementFilters): ChemicalElement[] {
  return list.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.state && !(e.standardState ?? "").endsWith(f.state)) return false;
    if (f.period && e.period !== f.period) return false;
    if (f.group && e.group !== f.group) return false;
    if (f.block && e.block !== f.block) return false;
    return true;
  });
}

export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Position dans la grille (18 colonnes, 10 lignes ; ligne 8 = espacement).
 * La/Ac restent dans le tableau principal (groupe 3) ; Ce–Lu et Th–Lr sont
 * placés sous le tableau, colonnes 4 à 17.
 */
export function gridPosition(el: ChemicalElement): { row: number; col: number } {
  if (el.group !== null) return { row: el.period, col: el.group };
  if (el.atomicNumber >= 58 && el.atomicNumber <= 71) return { row: 9, col: 4 + (el.atomicNumber - 58) };
  return { row: 10, col: 4 + (el.atomicNumber - 90) };
}
