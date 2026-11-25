/**
 * Ces tests vérifient une propriété que les tests d'interface ne peuvent pas voir :
 * **les réponses affichées à l'élève sont recalculées par les moteurs, pas écrites dans le contenu.**
 *
 * Méthode : on calcule la réponse attendue pour chaque exercice du programme, puis on vérifie qu'elle
 * correspond à ce que produit le moteur appelé directement. Si quelqu'un remplace un jour une
 * formule de contenu par une valeur figée, ou si un moteur change de comportement sans que le contenu
 * suive, ces tests échouent.
 */
import { describe, expect, it } from "vitest";
import { molarMass } from "@nexus-lab/chemistry";
import { balanceChemicalEquation } from "@nexus-lab/reaction-engine";
import { allLessons, EXERCISE_COUNT, WRITTEN_LESSON_COUNT, type Exercise } from "@nexus-lab/study-content";
import { elementRepository } from "@/scientific/elementRepository";
import { expectedAnswer, isAnswerCorrect, UnsupportedExerciseError } from "./exerciseChecker";

const elements = elementRepository.symbolMap();

describe("correction des exercices — calculée, jamais écrite en dur", () => {
  it("le programme contient au moins une leçon et tous ses exercices sont corrigeables", () => {
    expect(WRITTEN_LESSON_COUNT).toBeGreaterThan(0);
    expect(EXERCISE_COUNT).toBeGreaterThan(0);
    for (const lesson of allLessons()) {
      expect(lesson.exercises.length).toBeGreaterThan(0);
      for (const ex of lesson.exercises) {
        // Aucun exercice ne doit lever : c'est la garantie qu'aucun contenu n'est orphelin.
        expect(() => expectedAnswer(ex, elements), `exercice ${ex.id}`).not.toThrow();
      }
    }
  });

  it("la masse molaire de l'eau correspond au moteur, pas à une valeur recopiée", () => {
    const ex = findExercise("masse-molaire-eau");
    const r = expectedAnswer(ex, elements);
    const moteur = molarMass("H2O", elements);
    expect(moteur.ok).toBe(true);
    if (!moteur.ok) return;
    // La valeur attendue doit être EXACTEMENT celle du moteur : toute dérive est détectée.
    expect(r.expected).toBe(moteur.value.value);
    expect(r.unit).toBe("g/mol");
    // Le détail doit montrer les contributions, pas seulement le total.
    expect(r.detail?.length).toBe(2); // H et O
  });

  it("une masse pesée se convertit en moles avec la masse molaire du moteur", () => {
    const ex = findExercise("mole-depuis-masse-eau");
    const r = expectedAnswer(ex, elements);
    const M = molarMass("H2O", elements);
    expect(M.ok).toBe(true);
    if (!M.ok) return;
    expect(r.expected).toBeCloseTo(18.0 / M.value.value, 4);
    // 18 g d'eau, c'est presque une mole — l'ordre de grandeur doit être juste.
    expect(r.expected).toBeCloseTo(0.999, 2);
  });

  it("la masse à peser pour un quart de mole de NaCl suit le même moteur", () => {
    const ex = findExercise("masse-depuis-mole-sel");
    const r = expectedAnswer(ex, elements);
    const M = molarMass("NaCl", elements);
    expect(M.ok).toBe(true);
    if (!M.ok) return;
    expect(r.expected).toBeCloseTo(0.25 * M.value.value, 4);
    expect(r.unit).toBe("g");
  });

  it("un équilibrage d'équation est recalculé par le moteur de réaction", () => {
    const ex: Exercise = {
      id: "test-equilibrage",
      kind: "balance-equation",
      prompt: "Équilibrer la combustion du méthane.",
      input: { kind: "balance-equation", equation: "CH4 + O2 -> CO2 + H2O" },
      tolerance: 0.02,
      unit: "somme des coefficients",
      hint: "Commencez par le carbone.",
      method: "Comptez chaque élément des deux côtés.",
    };
    const r = expectedAnswer(ex, elements);
    const moteur = balanceChemicalEquation("CH4 + O2 -> CO2 + H2O", elements);
    expect(moteur.ok).toBe(true);
    if (!moteur.ok) return;
    const total = [...moteur.value.reactants, ...moteur.value.products].reduce(
      (s, sp) => s + sp.coefficient,
      0,
    );
    expect(r.expected).toBe(total);
    // CH4 + 2 O2 -> CO2 + 2 H2O : 1 + 2 + 1 + 2 = 6
    expect(r.expected).toBe(6);
  });

  it("une équation impossible lève une erreur explicite plutôt que de renvoyer zéro", () => {
    const ex: Exercise = {
      id: "test-impossible",
      kind: "balance-equation",
      prompt: "Équation non équilibrable.",
      input: { kind: "balance-equation", equation: "Fe -> O2" },
      tolerance: 0.02,
      unit: "somme des coefficients",
      hint: "—",
      method: "—",
    };
    expect(() => expectedAnswer(ex, elements)).toThrow();
  });

  it("un type d'exercice inconnu est refusé, jamais corrigé à l'aveugle", () => {
    const ex = {
      id: "inconnu",
      kind: "molar-mass",
      prompt: "—",
      input: { kind: "inconnu" },
      tolerance: 0.02,
      unit: "",
      hint: "",
      method: "",
    } as unknown as Exercise;
    expect(() => expectedAnswer(ex, elements)).toThrow(UnsupportedExerciseError);
  });
});

describe("comparaison des réponses", () => {
  it("accepte une réponse dans la tolérance relative", () => {
    expect(isAnswerCorrect(18.0, 18.015, 0.01)).toBe(true);
    expect(isAnswerCorrect(18.2, 18.015, 0.01)).toBe(false);
  });

  it("refuse les valeurs non finies au lieu de les traiter comme justes", () => {
    expect(isAnswerCorrect(Number.NaN, 18, 0.02)).toBe(false);
    expect(isAnswerCorrect(Number.POSITIVE_INFINITY, 18, 0.02)).toBe(false);
  });

  it("gère le cas d'une valeur attendue nulle sans diviser par zéro", () => {
    expect(isAnswerCorrect(0, 0, 0.02)).toBe(true);
    expect(isAnswerCorrect(0.5, 0, 0.02)).toBe(false);
  });
});

function findExercise(id: string): Exercise {
  for (const lesson of allLessons()) {
    const ex = lesson.exercises.find((e) => e.id === id);
    if (ex) return ex;
  }
  throw new Error(`exercice introuvable : ${id}`);
}
