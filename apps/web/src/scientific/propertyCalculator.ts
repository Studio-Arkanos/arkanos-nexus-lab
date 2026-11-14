/**
 * PropertyCalculator — façade unique des calculs locaux.
 * Chaque propriété calculable est listée explicitement avec sa version de modèle ;
 * toute autre demande renvoie « non pris en charge » (jamais d'estimation implicite).
 */
import { atomCount, parseFormula } from "./formula";
import { MASS_MODEL_VERSION, molarMass } from "./mass";
import type { ChemicalElement, ScientificProperty } from "@nexus-lab/domain";
import { fail, ok, type Result } from "@nexus-lab/domain";

export type ComputablePropertyKey = "molarMass" | "atomCount" | "elementCount";

export const COMPUTABLE_PROPERTIES: ReadonlyArray<{ key: ComputablePropertyKey; modelVersion: string; description: string }> = [
  { key: "molarMass", modelVersion: MASS_MODEL_VERSION, description: "Somme des masses atomiques conventionnelles à partir de la formule brute (3 décimales)." },
  { key: "atomCount", modelVersion: "formula-v1", description: "Nombre total d'atomes dans la formule brute." },
  { key: "elementCount", modelVersion: "formula-v1", description: "Nombre d'éléments distincts dans la formule brute." },
];

export function computeProperty(key: string, formula: string, elementsBySymbol: Map<string, ChemicalElement>): Result<ScientificProperty> {
  switch (key) {
    case "molarMass": {
      const r = molarMass(formula, elementsBySymbol);
      if (!r.ok) return r;
      return ok({
        key,
        label: "Masse molaire",
        value: r.value.value,
        unit: "g/mol",
        status: "computed",
        method: `NEXUS LAB ${MASS_MODEL_VERSION}`,
        sourceIds: ["pubchem-periodic-table"],
        note: `Contributions : ${r.value.contributions.map((c) => `${c.symbol}×${c.count} (${c.atomicWeight})`).join(", ")}.`,
      });
    }
    case "atomCount":
    case "elementCount": {
      const p = parseFormula(formula);
      if (!p.ok) return p;
      const value = key === "atomCount" ? atomCount(p.value.counts) : Object.keys(p.value.counts).length;
      return ok({ key, label: key === "atomCount" ? "Nombre d'atomes" : "Éléments distincts", value, status: "computed", method: "NEXUS LAB formula-v1", sourceIds: [] });
    }
    default:
      return fail(`Propriété « ${key} » non prise en charge dans cette version.`, true);
  }
}
