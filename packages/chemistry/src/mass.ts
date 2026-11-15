/**
 * Masse molaire et composition massique (%) à partir d'une formule brute.
 *
 * Méthode : somme des masses atomiques conventionnelles (colonne AtomicWeight du
 * tableau périodique PubChem, elle-même alignée sur les valeurs IUPAC
 * conventionnelles) pondérées par les indices.
 *
 * Conventions d'arrondi documentées :
 * - masse molaire totale : 3 décimales (`g/mol`, `mass-v1`) ;
 * - composition massique : `massFraction = subtotal / totalRaw` et `massPercent`
 *   arrondi à 2 décimales (`%`, `mass-composition-v1`).
 *
 * Les éléments sans masse atomique standard rendent le calcul impossible
 * → résultat « non pris en charge », jamais une estimation.
 */
import { fail, ok, type ChemicalElement, type Result } from "@nexus-lab/domain";
import { parseFormula, type ElementCounts } from "./formula";

export const MASS_MODEL_VERSION = "mass-v1";
export const COMPOSITION_MODEL_VERSION = "mass-composition-v1";

export interface MassContribution {
  symbol: string;
  count: number;
  atomicWeight: number;
  subtotal: number;
  massFraction: number;
  massPercent: number;
}

export interface MolarMassResult {
  value: number; // g/mol, arrondi à 3 décimales
  unit: "g/mol";
  counts: ElementCounts;
  contributions: MassContribution[];
  modelVersion: string;
  compositionModelVersion: string;
}

export function molarMassFromCounts(
  counts: ElementCounts,
  elementsBySymbol: Map<string, ChemicalElement>,
): Result<MolarMassResult> {
  const raw: Array<{ symbol: string; count: number; atomicWeight: number; subtotal: number }> = [];
  let total = 0;
  for (const [symbol, count] of Object.entries(counts)) {
    const el = elementsBySymbol.get(symbol);
    if (!el) return fail(`Symbole inconnu : ${symbol}.`);
    if (el.atomicWeight === null) {
      return fail(`Masse atomique standard indisponible pour ${symbol} : calcul non pris en charge.`, true);
    }
    const subtotal = el.atomicWeight * count;
    raw.push({ symbol, count, atomicWeight: el.atomicWeight, subtotal });
    total += subtotal;
  }
  if (total <= 0) return fail("Masse totale nulle : calcul impossible.");
  const contributions: MassContribution[] = raw.map((c) => {
    const massFraction = c.subtotal / total;
    return {
      ...c,
      massFraction,
      massPercent: round2(massFraction * 100),
    };
  });
  return ok({
    value: round3(total),
    unit: "g/mol",
    counts,
    contributions,
    modelVersion: MASS_MODEL_VERSION,
    compositionModelVersion: COMPOSITION_MODEL_VERSION,
  });
}

export function molarMass(formula: string, elementsBySymbol: Map<string, ChemicalElement>): Result<MolarMassResult> {
  const parsed = parseFormula(formula);
  if (!parsed.ok) return parsed;
  return molarMassFromCounts(parsed.value.counts, elementsBySymbol);
}

/** Raccourci explicite pour obtenir la composition massique triée par fraction décroissante. */
export function massComposition(
  formulaOrCounts: string | ElementCounts,
  elementsBySymbol: Map<string, ChemicalElement>,
): Result<{ totalMolarMass: number; unit: "g/mol"; contributions: MassContribution[]; modelVersion: string }> {
  const res = typeof formulaOrCounts === "string" ? molarMass(formulaOrCounts, elementsBySymbol) : molarMassFromCounts(formulaOrCounts, elementsBySymbol);
  if (!res.ok) return res;
  const sorted = [...res.value.contributions].sort((a, b) => b.massFraction - a.massFraction);
  return ok({
    totalMolarMass: res.value.value,
    unit: "g/mol",
    contributions: sorted,
    modelVersion: COMPOSITION_MODEL_VERSION,
  });
}

export function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
