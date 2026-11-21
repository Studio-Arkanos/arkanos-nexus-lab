/**
 * Vérification des parcours « Mode Étude » (`study-path-v1`).
 *
 * Deux familles de tests, volontairement séparées :
 * 1. **Cohérence du contenu** : structure, niveaux, outils cibles, identifiants uniques.
 * 2. **Exactitude des corrections** : chaque `check` doit accepter la réponse attendue et refuser
 *    une réponse fausse. C'est le test qui empêche de publier un parcours pédagogique faux — le
 *    risque le plus grave ici, puisqu'un élève apprendrait une erreur.
 */
import { describe, expect, it } from "vitest";
import { STUDY_LEVELS, STUDY_PATHS, STUDY_STEP_COUNT, studyPathById, type StudyLevel } from "./study/studyPath";

const LEVELS: StudyLevel[] = STUDY_LEVELS.map((l) => l.id);

/** Réponses correctes, recalculées indépendamment du contenu (valeurs analytiques). */
const CORRECT: Record<string, number> = {
  // Parcours atomes
  "atomes-molecules/lire-un-atome": 15.999,
  "atomes-molecules/compter-les-atomes": 2,
  "atomes-molecules/additionner": 18.015,
  "atomes-molecules/proportion": 88.81,
  // Parcours réactions
  "equilibrer-une-reaction/compter-de-chaque-cote": 4,
  "equilibrer-une-reaction/le-piege-de-loxygene": 2,
  "equilibrer-une-reaction/ce-que-ca-ne-prouve-pas": 0,
  // Parcours physique
  "chute-libre/la-formule": Math.sqrt(40 / 9.81),
  "chute-libre/la-masse-nimporte-pas": 1,
  "chute-libre/changer-de-planete": Math.sqrt(40 / 1.62),
};

describe("study-path-v1 — cohérence du contenu", () => {
  it("déclare trois niveaux de lecture et trois parcours", () => {
    expect(LEVELS).toEqual(["college", "lycee", "adulte"]);
    expect(STUDY_PATHS).toHaveLength(3);
    expect(STUDY_STEP_COUNT).toBeGreaterThanOrEqual(9);
  });

  it("chaque parcours a un identifiant unique, un titre et une durée réaliste", () => {
    const ids = STUDY_PATHS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of STUDY_PATHS) {
      expect(p.title.length).toBeGreaterThan(10);
      expect(p.hook.length).toBeGreaterThan(40);
      expect(p.minutes).toBeGreaterThan(0);
      expect(p.steps.length).toBeGreaterThan(0);
      expect(p.subjects.length).toBeGreaterThan(0);
    }
  });

  it("chaque étape est écrite dans les trois niveaux, sans texte vide ni doublon de niveau", () => {
    for (const p of STUDY_PATHS) {
      const stepIds = p.steps.map((s) => s.id);
      expect(new Set(stepIds).size).toBe(stepIds.length);
      for (const s of p.steps) {
        for (const level of LEVELS) {
          const text = s.body[level];
          expect(typeof text).toBe("string");
          // Un texte de niveau trop court signifie qu'il n'a pas été adapté, juste recopié.
          expect(text.length).toBeGreaterThan(80);
        }
        // Les trois niveaux doivent réellement différer : sinon la fonctionnalité est un décor.
        expect(new Set(LEVELS.map((l) => s.body[l])).size).toBe(3);
        expect(s.watchFor.length).toBeGreaterThan(20);
      }
    }
  });

  it("chaque outil cible pointe vers une route réelle de l'application", () => {
    const knownRoutes = ["/elements", "/elements/8", "/molecules", "/molecules/atelier", "/simulations", "/physique"];
    for (const p of STUDY_PATHS) {
      for (const s of p.steps) {
        if (!s.target) continue;
        const route = s.target.route;
        expect(knownRoutes.some((k) => route === k || route.startsWith(`${k}/`))).toBe(true);
        expect(s.target.actionLabel.length).toBeGreaterThan(5);
      }
    }
  });

  it("studyPathById retrouve un parcours et renvoie null pour un identifiant inconnu", () => {
    expect(studyPathById("chute-libre")?.title).toContain("plume");
    expect(studyPathById("inconnu")).toBeNull();
  });
});

describe("study-path-v1 — exactitude des corrections", () => {
  it("chaque défi a une réponse attendue connue du test", () => {
    const declared = STUDY_PATHS.flatMap((p) => p.steps.filter((s) => s.challenge).map((s) => `${p.id}/${s.id}`));
    expect(new Set(declared)).toEqual(new Set(Object.keys(CORRECT)));
  });

  it("accepte la réponse correcte pour chaque défi", () => {
    for (const p of STUDY_PATHS) {
      for (const s of p.steps) {
        if (!s.challenge) continue;
        const key = `${p.id}/${s.id}`;
        const expected = CORRECT[key]!;
        expect(s.challenge.check(expected), `réponse correcte refusée pour ${key}`).toBeNull();
      }
    }
  });

  it("refuse une réponse fausse, avec un message qui dit l'écart", () => {
    for (const p of STUDY_PATHS) {
      for (const s of p.steps) {
        if (!s.challenge) continue;
        const key = `${p.id}/${s.id}`;
        const expected = CORRECT[key]!;
        // Une réponse décalée de 50 % (ou +10 pour les petites valeurs proches de zéro).
        const wrong = expected === 0 ? 1 : expected * 1.5 + 0.5;
        const verdict = s.challenge.check(wrong);
        expect(verdict, `réponse fausse acceptée pour ${key}`).not.toBeNull();
        expect(verdict!.length).toBeGreaterThan(10);
      }
    }
  });

  it("refuse une saisie non numérique sans planter", () => {
    for (const p of STUDY_PATHS) {
      for (const s of p.steps) {
        if (!s.challenge) continue;
        expect(s.challenge.check(Number.NaN)).not.toBeNull();
        expect(s.challenge.check(Number.POSITIVE_INFINITY)).not.toBeNull();
      }
    }
  });

  it("vérifie les valeurs physiques contre le calcul analytique", () => {
    // t = √(2h/g) — recalculé ici sans passer par le contenu.
    const terre = Math.sqrt(40 / 9.81);
    const lune = Math.sqrt(40 / 1.62);
    expect(terre).toBeCloseTo(2.0193, 3);
    expect(lune).toBeCloseTo(4.9692, 3);
    // Le rapport doit valoir √6 : c'est la propriété physique qui rend l'étape crédible.
    expect(lune / terre).toBeCloseTo(Math.sqrt(9.81 / 1.62), 6);
    expect(Math.sqrt(9.81 / 1.62)).toBeCloseTo(Math.sqrt(6.0556), 4);
  });

  it("vérifie la masse molaire de l'eau contre les masses atomiques IUPAC", () => {
    const M_H = 1.008;
    const M_O = 15.999;
    expect(2 * M_H + M_O).toBeCloseTo(18.015, 6);
    // Fraction massique de l'oxygène : c'est la valeur de l'étape 4.
    expect((M_O / (2 * M_H + M_O)) * 100).toBeCloseTo(88.808, 2);
  });

  it("vérifie la conservation des atomes dans la combustion du méthane", () => {
    // CH₄ + 2 O₂ → CO₂ + 2 H₂O : 1 C, 4 H, 4 O de chaque côté.
    const left = { C: 1, H: 4, O: 2 * 2 };
    const right = { C: 1, H: 2 * 2, O: 2 + 2 * 1 };
    expect(left).toEqual(right);
  });
});
