/**
 * Correction des exercices d'Étude — **calculée par les moteurs existants**, jamais écrite en dur.
 *
 * ## Pourquoi ce module existe
 *
 * Un exercice de manuel contient sa réponse imprimée. Si le manuel se trompe, l'élève apprend une
 * erreur. Ici, la réponse est recalculée au moment de la vérification, à partir de la formule saisie
 * dans le contenu et des masses atomiques du jeu de données périodique.
 *
 * Conséquence concrète : si un moteur de chimie est corrigé, tous les exercices se corrigent en même
 * temps. Et si le contenu d'un exercice est incohérent avec le moteur, un test échoue — on ne publie
 * pas une leçon dont la correction ne tient pas.
 *
 * ## Ce que ce module ne fait pas
 *
 * Il ne duplique **aucun** calcul : il appelle `molarMass`, `balanceChemicalEquation` et les
 * opérations arithmétiques élémentaires. Le seul calcul propre est la conversion mole ↔ masse, qui
 * est une multiplication ou une division — la dupliquer dans un moteur n'aurait aucun sens.
 */
import type { ChemicalElement } from "@nexus-lab/domain";
import { molarMass } from "@nexus-lab/chemistry";
import { balanceChemicalEquation } from "@nexus-lab/reaction-engine";
import type { Exercise, ExerciseInput } from "@nexus-lab/study-content";

/** Résultat d'une correction : la valeur attendue est renvoyée pour pouvoir l'expliquer. */
export interface CheckResult {
  /** Valeur numérique attendue, calculée. */
  expected: number;
  /** Unité de la valeur attendue. */
  unit: string;
  /** Formule d'apprentissage lisible, construite à partir du calcul réel. */
  working: string;
  /** Détail des contributions (masse molaire) — sert à afficher le calcul, pas seulement le résultat. */
  detail?: Array<{ label: string; value: string }>;
}

export class UnsupportedExerciseError extends Error {
  constructor(kind: string) {
    super(`Type d'exercice non pris en charge : ${kind}`);
    this.name = "UnsupportedExerciseError";
  }
}

/**
 * Calcule la réponse attendue d'un exercice.
 *
 * @throws UnsupportedExerciseError si le type d'exercice n'a pas de moteur associé.
 */
export function expectedAnswer(exercise: Exercise, elements: Map<string, ChemicalElement>): CheckResult {
  return computeExpected(exercise.input, elements);
}

function computeExpected(input: ExerciseInput, elements: Map<string, ChemicalElement>): CheckResult {
  switch (input.kind) {
    case "molar-mass": {
      const r = molarMass(input.formula, elements);
      if (!r.ok) throw new Error(r.error);
      const detail = r.value.contributions.map((c) => ({
        label: `${c.count} × ${c.symbol}`,
        value: `${c.subtotal.toFixed(3)} g/mol`,
      }));
      return {
        expected: r.value.value,
        unit: "g/mol",
        working: `M(${input.formula}) = ${r.value.contributions
          .map((c) => `${c.count} × ${c.atomicWeight}`)
          .join(" + ")} = ${r.value.value} g/mol`,
        detail,
      };
    }
    case "mole-from-mass": {
      const r = molarMass(input.formula, elements);
      if (!r.ok) throw new Error(r.error);
      const moles = input.massG / r.value.value;
      return {
        expected: roundTo(moles, 4),
        unit: "mol",
        working: `n = m / M = ${input.massG} / ${r.value.value} = ${moles.toFixed(4)} mol`,
        detail: [
          { label: "masse pesée m", value: `${input.massG} g` },
          { label: "masse molaire M", value: `${r.value.value} g/mol` },
        ],
      };
    }
    case "mass-from-mole": {
      const r = molarMass(input.formula, elements);
      if (!r.ok) throw new Error(r.error);
      const mass = input.moles * r.value.value;
      return {
        expected: roundTo(mass, 4),
        unit: "g",
        working: `m = n × M = ${input.moles} × ${r.value.value} = ${mass.toFixed(4)} g`,
        detail: [
          { label: "quantité de matière n", value: `${input.moles} mol` },
          { label: "masse molaire M", value: `${r.value.value} g/mol` },
        ],
      };
    }
    case "balance-equation": {
      const r = balanceChemicalEquation(input.equation, elements);
      if (!r.ok) throw new Error(r.error);
      // La « réponse » d'un équilibrage est le nombre total de molécules mises en jeu :
      // c'est une valeur vérifiable qui prouve que l'équilibrage a bien été recalculé.
      const coefficients = [...r.value.reactants, ...r.value.products].map((s) => s.coefficient);
      const total = coefficients.reduce((sum: number, c: number) => sum + c, 0);
      return {
        expected: total,
        unit: "somme des coefficients",
        working: `Équation équilibrée : ${r.value.balancedEquation} — somme des coefficients = ${total}`,
        detail: [...r.value.reactants, ...r.value.products].map((sp) => ({
          label: sp.formula,
          value: `coefficient ${sp.coefficient}`,
        })),
      };
    }
    case "concentration": {
      const c = input.moles / input.volumeL;
      return {
        expected: roundTo(c, 4),
        unit: "mol/L",
        working: `C = n / V = ${input.moles} / ${input.volumeL} = ${c.toFixed(4)} mol/L`,
        detail: [
          { label: "n", value: `${input.moles} mol` },
          { label: "V", value: `${input.volumeL} L` },
        ],
      };
    }
    default: {
      // `never` : si un nouveau type est ajouté au contenu sans être traité ici,
      // le compilateur refuse de compiler plutôt que de laisser passer l'exercice.
      const exhaustive: never = input;
      throw new UnsupportedExerciseError((exhaustive as { kind: string }).kind);
    }
  }
}

/**
 * Compare la réponse de l'élève à la valeur calculée.
 *
 * La tolérance est **relative**, pas absolue : 2 % d'erreur sur 18 g/mol est acceptable, 2 % sur
 * 0,0001 mol ne l'est pas de la même façon. Une tolérance absolue unique serait fausse dans un cas ou
 * dans l'autre.
 */
export function isAnswerCorrect(
  answer: number,
  expected: number,
  tolerance: number,
): boolean {
  if (!Number.isFinite(answer) || !Number.isFinite(expected)) return false;
  if (expected === 0) return Math.abs(answer) <= tolerance;
  return Math.abs(answer - expected) / Math.abs(expected) <= tolerance;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}
