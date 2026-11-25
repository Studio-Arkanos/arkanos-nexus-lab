/**
 * Catalogue de contenu pédagogique.
 *
 * ## Ce qui est rédigé, et ce qui ne l'est pas
 *
 * Un seul domaine est rempli à ce stade : « Quantité de matière », avec une leçon complète. Les
 * autres domaines du programme de Seconde sont **déclarés** mais vides, et l'interface le dit
 * explicitement plutôt que d'afficher une page blanche.
 *
 * C'est volontaire : le brief exige de ne pas publier de contenu scientifique non vérifié. Un chapitre
 * annoncé « à venir » est honnête ; un chapitre rempli de texte générique ne l'est pas.
 */
import type { Curriculum, Domain, GradeLevel, Lesson } from "./types";
import { domaineQuantiteMatiere } from "./content/seconde";

/** Domaines du programme, y compris ceux qui n'ont pas encore de contenu rédigé. */
const domainesVides: Domain[] = [
  {
    id: "constitution-matiere",
    grade: "seconde",
    subject: "chimie",
    title: "Constitution de la matière",
    goal:
      "Distinguer un corps pur d'un mélange, lire une formule chimique et repérer les ions présents dans une solution.",
    order: 1,
    chapters: [],
  },
  {
    id: "transformations",
    grade: "seconde",
    subject: "chimie",
    title: "Transformations chimiques",
    goal:
      "Écrire et équilibrer une équation de réaction en respectant la conservation des éléments et des charges.",
    order: 2,
    chapters: [],
  },
  {
    id: "solutions",
    grade: "seconde",
    subject: "chimie",
    title: "Solutions chimiques",
    goal:
      "Préparer une solution de concentration connue et calculer une dilution.",
    order: 4,
    chapters: [],
  },
  {
    id: "structure-moleculaire",
    grade: "seconde",
    subject: "chimie",
    title: "Structure moléculaire",
    goal:
      "Passer d'une formule brute à une formule développée et repérer la géométrie d'une molécule simple.",
    order: 5,
    chapters: [],
  },
];

export const CURRICULUM: Curriculum = {
  version: "curriculum-1.0.0",
  retrievedAt: "2026-11-15",
  subject: "chimie",
  grades: ["seconde", "premiere", "terminale"],
  domains: [domainesVides[0]!, domainesVides[1]!, domaineQuantiteMatiere, domainesVides[2]!, domainesVides[3]!],
};

export function domainsForGrade(grade: GradeLevel): Domain[] {
  return CURRICULUM.domains.filter((d) => d.grade === grade).sort((a, b) => a.order - b.order);
}

export function domainById(id: string): Domain | null {
  return CURRICULUM.domains.find((d) => d.id === id) ?? null;
}

/** Toutes les leçons du programme, à plat — pratique pour les compteurs et la recherche. */
export function allLessons(): Lesson[] {
  return CURRICULUM.domains.flatMap((d) => d.chapters.flatMap((c) => c.lessons));
}

export function lessonById(id: string): Lesson | null {
  return allLessons().find((l) => l.id === id) ?? null;
}

/** Nombre de leçons effectivement rédigées (les chapitres déclarés vides ne comptent pas). */
export const WRITTEN_LESSON_COUNT = allLessons().length;

/** Nombre total d'exercices vérifiés par calcul. */
export const EXERCISE_COUNT = allLessons().reduce((n, l) => n + l.exercises.length, 0);
