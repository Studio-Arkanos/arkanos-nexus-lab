/**
 * Masse molaire à partir d'une formule brute.
 *
 * Méthode : somme des masses atomiques conventionnelles (colonne AtomicWeight du
 * tableau périodique PubChem, elle-même alignée sur les valeurs IUPAC
 * conventionnelles) pondérées par les indices.
 *
 * Convention d'arrondi documentée : résultat arrondi à 3 décimales (g/mol).
 * Les éléments sans masse atomique standard (ex. éléments synthétiques) rendent
 * le calcul impossible → résultat « non pris en charge », jamais une estimation.
 *
 * Version du modèle : mass-v1
 */
import { parseFormula, type ElementCounts } from "./formula";
import { fail, ok, type ChemicalElement, type Result } from "@nexus-lab/domain";

export const MASS_MODEL_VERSION = "mass-v1";

export interface MolarMassResult {
  value: number; // g/mol, arrondi à 3 décimales
  unit: "g/mol";
  counts: ElementCounts;
  contributions: Array<{ symbol: string; count: number; atomicWeight: number; subtotal: number }>;
  modelVersion: string;
}

export function molarMassFromCounts(
  counts: ElementCounts,
  elementsBySymbol: Map<string, ChemicalElement>,
): Result<MolarMassResult> {
  const contributions: MolarMassResult["contributions"] = [];
  let total = 0;
  for (const [symbol, count] of Object.entries(counts)) {
    const el = elementsBySymbol.get(symbol);
    if (!el) return fail(`Symbole inconnu : ${symbol}.`);
    if (el.atomicWeight === null) {
      return fail(`Masse atomique standard indisponible pour ${symbol} : calcul non pris en charge.`, true);
    }
    const subtotal = el.atomicWeight * count;
    contributions.push({ symbol, count, atomicWeight: el.atomicWeight, subtotal });
    total += subtotal;
  }
  return ok({
    value: round3(total),
    unit: "g/mol",
    counts,
    contributions,
    modelVersion: MASS_MODEL_VERSION,
  });
}

export function molarMass(formula: string, elementsBySymbol: Map<string, ChemicalElement>): Result<MolarMassResult> {
  const parsed = parseFormula(formula);
  if (!parsed.ok) return parsed;
  return molarMassFromCounts(parsed.value.counts, elementsBySymbol);
}

export function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}
