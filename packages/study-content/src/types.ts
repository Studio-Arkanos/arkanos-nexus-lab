/**
 * Modèle de contenu pédagogique — NEXUS LAB Étude.
 *
 * ## Principe
 *
 * Ce paquet ne **calcule rien**. Il décrit la structure d'un programme scolaire et le texte des
 * leçons. Toute réponse numérique, toute correction d'exercice, toute masse molaire est produite par
 * les moteurs existants (`@nexus-lab/chemistry`, `reaction-engine`, `wetlab-engine`).
 *
 * La raison est simple : si une correction était écrite en dur dans un fichier de contenu, elle
 * deviendrait fausse le jour où un moteur est corrigé, et personne ne s'en apercevrait. En la
 * recalculant, une erreur de contenu se transforme en échec de test.
 *
 * ## Pourquoi un paquet séparé
 *
 * Les parcours de la version 0.13 vivaient dans `@nexus-lab/physics-engine`, un moteur de physique,
 * alors qu'ils contenaient du contenu de chimie. Ce paquet est neutre : il accueillera la physique,
 * la biologie ou les mathématiques sans changer de nom.
 */

/** Niveau scolaire visé. Le référentiel est « international adapté » : trois niveaux, pas six. */
export type GradeLevel = "seconde" | "premiere" | "terminale";

/** Discipline. Une seule pour l'instant — le brief l'impose, et c'est une contrainte saine. */
export type Subject = "chimie";

/**
 * Domaine du programme (grande partie du cours).
 * Les identifiants sont stables : ils servent de clé d'URL et de stockage de progression.
 */
export type DomainId =
  | "constitution-matiere"
  | "transformations"
  | "quantite-matiere"
  | "solutions"
  | "structure-moleculaire";

export interface Domain {
  id: string;
  grade: GradeLevel;
  subject: Subject;
  title: string;
  /** Une phrase qui dit à l'élève ce qu'il saura faire, pas ce qu'il va « voir ». */
  goal: string;
  order: number;
  chapters: Chapter[];
}

export interface Chapter {
  id: string;
  domainId: string;
  title: string;
  /** Prérequis explicitement nommés : le principe de progressivité du brief. */
  prerequisites: string[];
  order: number;
  lessons: Lesson[];
}

/**
 * Niveau de lecture d'une explication.
 *
 * Trois niveaux existaient déjà dans la version 0.13 (`college` / `lycee` / `adulte`) et étaient
 * utilisés par la page Étude. On les conserve à l'identique pour ne pas casser l'existant : le brief
 * demande de faire évoluer, pas de remplacer.
 */
export type ReadingLevel = "college" | "lycee" | "adulte";

export interface LessonSection {
  id: string;
  title: string;
  /** Corps de texte par niveau de lecture. Tous les niveaux doivent être renseignés. */
  body: Record<ReadingLevel, string>;
  /**
   * Formule affichée, en notation lisible (`n = m / M`).
   * Volontairement du texte brut : aucun moteur de rendu mathématique n'est embarqué, et une formule
   * simple se lit très bien en texte. Le jour où une formule complexe l'exigera, la décision sera
   * prise explicitement (voir ADR 0023).
   */
  formula?: string;
  /** Légende de la formule : à quoi servent chaque symbole et son unité. */
  formulaLegend?: string[];
}

/**
 * Exercice à correction **calculée**.
 *
 * `kind` détermine quel moteur produit la réponse. Aucun énoncé ne contient sa propre solution
 * chiffrée : la solution affichée est dérivée du calcul au moment de l'exécution.
 */
export type ExerciseKind =
  | "molar-mass"
  | "mole-from-mass"
  | "mass-from-mole"
  | "balance-equation"
  | "concentration";

export interface Exercise {
  id: string;
  kind: ExerciseKind;
  prompt: string;
  /** Données d'entrée du calcul — jamais la réponse. */
  input: ExerciseInput;
  /** Tolérance relative acceptée sur la réponse numérique (0,02 = 2 %). */
  tolerance: number;
  unit: string;
  hint: string;
  /** Explication de la méthode, sans le résultat chiffré : celui-ci est calculé. */
  method: string;
}

export type ExerciseInput =
  | { kind: "molar-mass"; formula: string }
  | { kind: "mole-from-mass"; formula: string; massG: number }
  | { kind: "mass-from-mole"; formula: string; moles: number }
  | { kind: "balance-equation"; equation: string }
  | { kind: "concentration"; moles: number; volumeL: number };

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  /** Question d'accroche : le brief demande d'expliquer le pourquoi avant le comment. */
  hook: string;
  minutes: number;
  order: number;
  sections: LessonSection[];
  /** Exercices vérifiés par calcul, dans l'ordre de difficulté. */
  exercises: Exercise[];
  /**
   * Lien vers un outil réel de NEXUS LAB, avec les valeurs pré-remplies.
   * C'est ce qui distingue Étude d'un manuel statique : l'élève manipule le moteur.
   */
  tool?: {
    route: string;
    query: Record<string, string>;
    label: string;
  };
  /** Références documentaires — le brief exige une référence par contenu publié. */
  references: LessonReference[];
}

export interface LessonReference {
  label: string;
  /** `null` quand la référence est un ouvrage sans URL : on ne fabrique pas de lien. */
  url: string | null;
  kind: "manuel" | "institution" | "dataset" | "publication";
}

export interface Curriculum {
  version: string;
  retrievedAt: string;
  subject: Subject;
  grades: GradeLevel[];
  domains: Domain[];
}

export const GRADE_LABELS: Record<GradeLevel, string> = {
  seconde: "Seconde",
  premiere: "Première",
  terminale: "Terminale",
};

export const READING_LEVEL_LABELS: Record<ReadingLevel, string> = {
  college: "Collège / école",
  lycee: "Lycée",
  adulte: "Adulte curieux",
};
