/**
 * Tests du paquet de contenu — invariants de structure et de sourçage.
 *
 * Ces tests n'ont pas besoin des moteurs : ils vérifient ce qui rend un programme scolaire utilisable
 * et publiable, indépendamment de tout calcul. Les tests de correction (`apps/web`, `contentIntegrity`,
 * `exerciseChecker`) vérifient l'autre moitié de la chaîne.
 *
 * Séparation volontaire : le paquet de contenu doit rester testable **sans** charger un moteur de
 * chimie — c'est la raison d'être de son extraction hors de `physics-engine`.
 */
import { describe, expect, it } from "vitest";
import { CURRICULUM, EXERCISE_COUNT, WRITTEN_LESSON_COUNT, allLessons, domainById, domainsForGrade, lessonById } from "./curriculum";
import { GRADE_LABELS, READING_LEVEL_LABELS } from "./types";

describe("curriculum — structure", () => {
  it("déclare les trois niveaux du programme", () => {
    expect(CURRICULUM.grades).toEqual(["seconde", "premiere", "terminale"]);
    expect(CURRICULUM.subject).toBe("chimie");
  });

  it("porte une date de récupération valide (traçabilité du contenu)", () => {
    expect(CURRICULUM.version).toMatch(/^curriculum-\d+\.\d+\.\d+$/);
    expect(CURRICULUM.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(CURRICULUM.retrievedAt))).toBe(false);
  });

  it("n'a aucun identifiant de domaine en double", () => {
    const ids = CURRICULUM.domains.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("n'a aucun identifiant de leçon en double, dans tout le programme", () => {
    const ids = allLessons().map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("n'a aucun identifiant de chapitre en double", () => {
    const ids = CURRICULUM.domains.flatMap((d) => d.chapters.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("relie chaque chapitre à son domaine et chaque leçon à son chapitre", () => {
    // Une référence croisée incohérente produirait un fil d'Ariane faux, ou un lien mort.
    for (const domain of CURRICULUM.domains) {
      for (const chapter of domain.chapters) {
        expect(chapter.domainId, `chapitre ${chapter.id}`).toBe(domain.id);
        for (const lesson of chapter.lessons) {
          expect(lesson.chapterId, `leçon ${lesson.id}`).toBe(chapter.id);
        }
      }
    }
  });

  it("donne à chaque domaine de Seconde un objectif pédagogique réel", () => {
    for (const domain of domainsForGrade("seconde")) {
      expect(domain.title.trim()).not.toBe("");
      // L'objectif doit dire ce que l'élève saura faire — pas seulement nommer le thème.
      expect(domain.goal.length, `objectif trop court : ${domain.id}`).toBeGreaterThan(30);
    }
  });

  it("trie les domaines d'un niveau par ordre croissant", () => {
    for (const grade of CURRICULUM.grades) {
      const orders = domainsForGrade(grade).map((d) => d.order);
      expect([...orders].sort((a, b) => a - b)).toEqual(orders);
    }
  });
});

describe("curriculum — accès", () => {
  it("retrouve un domaine par son identifiant, et renvoie null sinon", () => {
    const domain = domainsForGrade("seconde")[0]!;
    expect(domainById(domain.id)?.id).toBe(domain.id);
    expect(domainById("domaine-inexistant")).toBeNull();
  });

  it("retrouve une leçon par son identifiant, et renvoie null sinon", () => {
    const lesson = allLessons()[0]!;
    expect(lessonById(lesson.id)?.id).toBe(lesson.id);
    expect(lessonById("lecon-inexistante")).toBeNull();
  });

  it("compte les leçons rédigées et les exercices sans les gonfler", () => {
    // Les domaines déclarés vides ne doivent pas compter : sinon l'interface annoncerait un
    // programme plus riche qu'il ne l'est.
    const declaredButEmpty = CURRICULUM.domains.filter((d) => d.chapters.length === 0);
    expect(declaredButEmpty.length).toBeGreaterThan(0);
    expect(WRITTEN_LESSON_COUNT).toBe(allLessons().length);
    expect(EXERCISE_COUNT).toBe(allLessons().reduce((n, l) => n + l.exercises.length, 0));
    expect(EXERCISE_COUNT).toBeGreaterThan(0);
  });

  it("ne renvoie aucun domaine pour un niveau sans contenu déclaré", () => {
    // Première et Terminale sont annoncées « en préparation » : la liste doit être vide, pas remplie
    // de domaines fantômes.
    expect(domainsForGrade("premiere")).toEqual([]);
    expect(domainsForGrade("terminale")).toEqual([]);
  });
});

describe("lessons — qualité éditoriale", () => {
  const lessons = allLessons();

  it("donne à chaque leçon un titre, une accroche et une durée plausible", () => {
    for (const lesson of lessons) {
      expect(lesson.title.trim()).not.toBe("");
      // L'accroche est une question ou une mise en situation, pas un rappel de titre.
      expect(lesson.hook.length, `accroche trop courte : ${lesson.id}`).toBeGreaterThan(30);
      expect(lesson.minutes, `durée invraisemblable : ${lesson.id}`).toBeGreaterThanOrEqual(5);
      expect(lesson.minutes).toBeLessThanOrEqual(60);
    }
  });

  it("exige une référence pour chaque leçon publiée", () => {
    // Principe non négociable : pas de contenu scientifique sans source.
    for (const lesson of lessons) {
      expect(lesson.references.length, `leçon sans référence : ${lesson.id}`).toBeGreaterThan(0);
      for (const ref of lesson.references) {
        expect(ref.label.trim()).not.toBe("");
        // Une référence sans URL est permise (ouvrage papier), mais jamais une URL inventée.
        if (ref.url !== null) expect(ref.url).toMatch(/^https:\/\//);
      }
    }
  });

  it("n'invente pas d'URL en fabriquant un lien à partir d'un libellé", () => {
    for (const lesson of lessons) {
      for (const ref of lesson.references) {
        if (ref.url !== null) {
          expect(ref.url).not.toContain("example.");
          expect(ref.url).not.toContain("localhost");
        }
      }
    }
  });

  it("remplit les trois niveaux de lecture de chaque section", () => {
    for (const lesson of lessons) {
      for (const section of lesson.sections) {
        for (const level of Object.keys(READING_LEVEL_LABELS) as Array<keyof typeof READING_LEVEL_LABELS>) {
          expect(section.body[level].trim(), `${lesson.id}/${section.id}/${level}`).not.toBe("");
        }
      }
    }
  });

  it("n'expose jamais une section vide de formule sans légende", () => {
    // Une formule sans légende est illisible pour qui ne connaît pas la notation : c'est justement
    // l'élève visé.
    for (const lesson of lessons) {
      for (const section of lesson.sections) {
        if (section.formula) {
          expect(section.formulaLegend?.length, `formule sans légende : ${lesson.id}/${section.id}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("donne à chaque exercice un énoncé, une méthode et un indice distincts", () => {
    for (const lesson of lessons) {
      for (const ex of lesson.exercises) {
        expect(ex.prompt.trim()).not.toBe("");
        expect(ex.method.trim()).not.toBe("");
        expect(ex.hint.trim()).not.toBe("");
        // L'indice ne doit pas être une copie de la méthode : il sert à débloquer, pas à tout dire.
        expect(ex.hint).not.toBe(ex.method);
      }
    }
  });

  it("ne stocke aucune solution chiffrée dans un énoncé", () => {
    // Détection grossière mais efficace : une méthode qui annoncerait « = 18,0 g/mol » figerait une
    // réponse dans le contenu, hors de portée d'une correction de moteur.
    for (const lesson of lessons) {
      for (const ex of lesson.exercises) {
        expect(ex.method).not.toMatch(/=\s*\d+([.,]\d+)?\s*(g|mol|g\/mol)/);
      }
    }
  });

  it("pointe l'outil vers une route interne avec des paramètres non vides", () => {
    for (const lesson of lessons) {
      if (!lesson.tool) continue;
      expect(lesson.tool.route.startsWith("/")).toBe(true);
      expect(lesson.tool.label.trim()).not.toBe("");
      for (const [key, value] of Object.entries(lesson.tool.query)) {
        expect(key.trim()).not.toBe("");
        expect(value.trim()).not.toBe("");
      }
    }
  });
});

describe("libellés", () => {
  it("traduit chaque niveau scolaire et chaque niveau de lecture", () => {
    for (const grade of CURRICULUM.grades) {
      expect(GRADE_LABELS[grade]).toBeTruthy();
    }
    for (const level of Object.keys(READING_LEVEL_LABELS)) {
      expect(READING_LEVEL_LABELS[level as keyof typeof READING_LEVEL_LABELS]).toBeTruthy();
    }
  });

  it("n'a pas deux niveaux de lecture avec le même libellé", () => {
    const labels = Object.values(READING_LEVEL_LABELS);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
