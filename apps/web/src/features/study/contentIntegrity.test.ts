/**
 * Tests de la chaîne pédagogique complète : contenu → correction → réponse → progression.
 *
 * Les tests du `exerciseChecker` vérifient chaque type d'exercice isolément. Ce fichier vérifie autre
 * chose, et c'est ce qui manquait : que le **contenu réel** livré aux élèves soit corrigeable. Un
 * exercice isolé peut être juste alors qu'une leçon publiée contient une formule mal orthographiée ou
 * un type d'exercice que le correcteur ne connaît pas.
 *
 * Ce sont donc des tests de garde éditoriale : ils échouent si quelqu'un ajoute une leçon sans que la
 * correction suive, ou si un exercice est ajouté sans réponse calculable.
 */
import { describe, expect, it } from "vitest";
import { CURRICULUM, allLessons, type Exercise } from "@nexus-lab/study-content";
import { elementRepository } from "@/scientific/elementRepository";
import { expectedAnswer, isAnswerCorrect } from "./exerciseChecker";

const elements = elementRepository.symbolMap();
const lessons = allLessons();

/** Tous les exercices de tout le contenu rédigé. */
const everyExercise: Array<{ lessonId: string; exercise: Exercise }> = lessons.flatMap((l) =>
  l.exercises.map((exercise) => ({ lessonId: l.id, exercise })),
);

describe("contenu pédagogique — garde éditoriale", () => {
  it("le contenu rédigé n'est pas vide (sinon les tests suivants ne prouveraient rien)", () => {
    expect(lessons.length).toBeGreaterThan(0);
    expect(everyExercise.length).toBeGreaterThan(0);
  });

  it("chaque exercice publié a une réponse calculable par les moteurs", () => {
    const failures: string[] = [];
    for (const { lessonId, exercise } of everyExercise) {
      try {
        const c = expectedAnswer(exercise, elements);
        if (!Number.isFinite(c.expected)) failures.push(`${lessonId}/${exercise.id} : valeur non finie`);
        if (!c.unit.trim()) failures.push(`${lessonId}/${exercise.id} : unité vide`);
        if (!c.working.trim()) failures.push(`${lessonId}/${exercise.id} : aucun calcul explicatif`);
      } catch (e) {
        failures.push(`${lessonId}/${exercise.id} : ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("la réponse attendue n'est jamais stockée dans le contenu", () => {
    // Invariant central : une leçon ne doit pas contenir sa réponse. Ici on vérifie la forme du
    // modèle — un exercice porte un énoncé, une méthode et une tolérance, pas une solution.
    for (const { exercise } of everyExercise) {
      expect(Object.keys(exercise)).not.toContain("answer");
      expect(Object.keys(exercise)).not.toContain("expected");
      expect(Object.keys(exercise)).not.toContain("solution");
    }
  });

  it("la tolérance est cohérente avec l'unité annoncée", () => {
    for (const { exercise } of everyExercise) {
      // Une tolérance négative rendrait toute réponse fausse ; zéro exigerait l'exactitude flottante.
      expect(exercise.tolerance).toBeGreaterThan(0);
      expect(exercise.tolerance).toBeLessThan(0.5);
      expect(exercise.unit.trim()).not.toBe("");
    }
  });

  it("la réponse attendue est acceptée, et une valeur franchement fausse est refusée", () => {
    for (const { exercise } of everyExercise) {
      const { expected } = expectedAnswer(exercise, elements);
      expect(isAnswerCorrect(expected, expected, exercise.tolerance)).toBe(true);
      // Écart de 100 % : doit être refusé quelle que soit la tolérance retenue.
      expect(isAnswerCorrect(expected * 2, expected, exercise.tolerance)).toBe(false);
    }
  });

  it("une réponse correcte arrondie comme un élève l'écrirait reste acceptée", () => {
    // Cas concret : M(H₂O) vaut 18,015… Un élève répond « 18,0 » et doit avoir juste. Si la
    // tolérance relative était mal réglée, ce test — et l'élève — échoueraient.
    const molarMassExercises = everyExercise.filter((e) => e.exercise.input.kind === "molar-mass");
    expect(molarMassExercises.length).toBeGreaterThan(0);
    for (const { exercise } of molarMassExercises) {
      const { expected } = expectedAnswer(exercise, elements);
      const asWrittenByStudent = Number(expected.toFixed(1));
      expect(isAnswerCorrect(asWrittenByStudent, expected, exercise.tolerance)).toBe(true);
    }
  });

  it("chaque leçon a ses références, ses sections et ses trois niveaux de lecture", () => {
    for (const lesson of lessons) {
      expect(lesson.references.length, `${lesson.id} sans référence`).toBeGreaterThan(0);
      expect(lesson.sections.length, `${lesson.id} sans section`).toBeGreaterThan(0);
      for (const section of lesson.sections) {
        // Aucun niveau ne doit être vide : un élève en « collège » ne doit pas voir un blanc.
        expect(section.body.college.trim(), `${lesson.id}/${section.id} collège`).not.toBe("");
        expect(section.body.lycee.trim(), `${lesson.id}/${section.id} lycée`).not.toBe("");
        expect(section.body.adulte.trim(), `${lesson.id}/${section.id} adulte`).not.toBe("");
      }
    }
  });

  it("les identifiants de leçon sont uniques dans tout le programme", () => {
    const ids = lessons.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("chaque leçon déclarée dans un domaine est retrouvable par son id", () => {
    // Le routeur résout une leçon par son id : un domaine qui pointe vers une leçon absente
    // produirait un lien mort dans l'interface.
    for (const domain of CURRICULUM.domains) {
      for (const chapter of domain.chapters) {
        for (const lesson of chapter.lessons) {
          expect(lessons.some((l) => l.id === lesson.id), `${domain.id}/${chapter.id}/${lesson.id}`).toBe(true);
        }
      }
    }
  });

  it("tous les domaines déclarés appartiennent à un niveau annoncé", () => {
    // Un domaine rattaché à un niveau absent de `grades` n'apparaîtrait dans aucun sélecteur :
    // le contenu existerait sans être atteignable.
    for (const domain of CURRICULUM.domains) {
      expect(CURRICULUM.grades).toContain(domain.grade);
    }
  });

  it("les domaines d'un même niveau ont des ordres distincts et lisibles", () => {
    const byGrade = new Map<string, number[]>();
    for (const domain of CURRICULUM.domains) {
      const list = byGrade.get(domain.grade) ?? [];
      list.push(domain.order);
      byGrade.set(domain.grade, list);
    }
    for (const [, orders] of byGrade) {
      expect(new Set(orders).size, `ordres dupliqués : ${orders.join(",")}`).toBe(orders.length);
    }
  });

  it("les exercices n'utilisent que des types de correction pris en charge", () => {
    const kinds = new Set(everyExercise.map((e) => e.exercise.input.kind));
    // Si un nouveau type apparaît dans le contenu sans correcteur, la liste ci-dessous doit être
    // mise à jour — et le test échouera, ce qui est le but.
    const supported = ["molar-mass", "mole-from-mass", "mass-from-mole", "balance-equation", "concentration"];
    for (const kind of kinds) expect(supported).toContain(kind);
  });
});
