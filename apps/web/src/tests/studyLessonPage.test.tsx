/**
 * Tests de la page de leçon — de l'affichage à la progression enregistrée.
 *
 * Ce fichier couvre la chaîne que les tests unitaires laissent dans l'ombre : un élève ouvre la
 * leçon, lit, se trompe, se corrige, et sa réussite est enregistrée. Chaque étape est vérifiée à
 * travers le DOM, pas en appelant les fonctions directement.
 *
 * Ce qui n'est **pas** vérifié ici, et qui doit être dit clairement : le rendu visuel réel (CSS,
 * polices, largeur d'écran) et le comportement sur le PC cible. Le bac à sable n'a pas de navigateur
 * graphique ; ces points restent à valider sur machine.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/app/PreferencesContext";
import { ToastProvider } from "@/components/ui";
import { fr } from "@/i18n/fr";
import { clearProgress, getProgress } from "@/storage/studyProgress";
import StudyLessonPage from "@/features/study/StudyLessonPage";

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

let root: Root | null = null;
let container: HTMLElement | null = null;

beforeAll(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  if (root) {
    const r = root;
    await act(async () => r.unmount());
  }
  container?.remove();
  root = null;
  container = null;
  await clearProgress("mole-definition");
});

async function renderLesson(lessonId: string): Promise<HTMLElement> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const r = root;
  await act(async () => {
    r.render(
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[`/etude/lecon/${lessonId}`]}>
            <Routes>
              <Route path="/etude/lecon/:lessonId" element={<StudyLessonPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>,
    );
  });
  await settle();
  return container;
}

/** Laisse IndexedDB (mocké en mémoire par happy-dom) et les effets se terminer. */
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((res) => setTimeout(res, 20));
    });
  }
}

/** Saisit une valeur dans un champ et déclenche le `change` React. */
async function typeInto(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function buttonByText(scope: HTMLElement, text: string): HTMLButtonElement | null {
  return (
    [...scope.querySelectorAll("button")].find((b) => (b.textContent ?? "").trim().includes(text)) ?? null
  );
}

async function click(el: HTMLElement | null): Promise<void> {
  expect(el).not.toBeNull();
  await act(async () => {
    el!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle();
}

describe("page de leçon — parcours complet d'un élève", () => {
  it("affiche le titre, l'accroche, les sections et les exercices", async () => {
    const c = await renderLesson("mole-definition");
    const t = c.textContent ?? "";
    // Le titre de la leçon tel qu'il est publié.
    expect(t).toContain("Pourquoi les chimistes comptent en moles");
    // L'accroche doit être présente : c'est elle qui donne l'envie de lire.
    expect(t).toContain("cuillère d'eau");
    expect(t).toContain(fr.study.lesson.toolTitle);
    expect(t).toContain(fr.study.lesson.exercisesTitle);
    expect(t).toContain(fr.study.lesson.referencesTitle);
    // Les trois exercices du contenu doivent être présents.
    expect(t).toContain(`${fr.study.lesson.exerciseWord} 1`);
    expect(t).toContain(`${fr.study.lesson.exerciseWord} 3`);
  });

  it("affiche les formules en texte, sans image ni rendu mathématique externe", async () => {
    const c = await renderLesson("mole-definition");
    // Une formule doit rester du texte sélectionnable : pas de <img> de formule.
    const formulaBlocks = c.querySelectorAll(".study-formula");
    expect(formulaBlocks.length).toBeGreaterThan(0);
    expect(c.querySelectorAll(".study-formula img").length).toBe(0);
    expect(c.querySelectorAll(".study-formula code").length).toBeGreaterThan(0);
  });

  it("ne montre aucune réponse avant que l'élève ait répondu", async () => {
    const c = await renderLesson("mole-definition");
    const t = c.textContent ?? "";
    // Invariant pédagogique : la réponse attendue ne doit pas être lisible dans la page au chargement.
    expect(t).not.toContain(fr.study.lesson.expectedWas);
    expect(t).not.toContain(fr.study.lesson.correct);
  });

  it("accepte une réponse juste, la confirme et enregistre la réussite", async () => {
    const c = await renderLesson("mole-definition");
    const input = c.querySelector<HTMLInputElement>("input");
    expect(input).not.toBeNull();

    // M(H₂O) ≈ 18,015 g/mol — un élève écrit 18,0.
    await typeInto(input!, "18.0");
    await click(buttonByText(c, fr.study.lesson.checkAction));

    expect(c.textContent ?? "").toContain(fr.study.lesson.correct);

    const progress = await getProgress("mole-definition");
    expect(progress.solvedExerciseIds).toContain("masse-molaire-eau");
    expect(progress.attempts["masse-molaire-eau"]).toBe(1);
    expect(progress.completed).toBe(false); // une leçon, trois exercices
  });

  it("refuse une réponse fausse, donne la valeur attendue et compte la tentative", async () => {
    const c = await renderLesson("mole-definition");
    const input = c.querySelector<HTMLInputElement>("input")!;

    await typeInto(input, "42");
    await click(buttonByText(c, fr.study.lesson.checkAction));

    const t = c.textContent ?? "";
    expect(t).toContain(fr.study.lesson.incorrect);
    expect(t).toContain(fr.study.lesson.expectedWas);

    const progress = await getProgress("mole-definition");
    expect(progress.solvedExerciseIds).not.toContain("masse-molaire-eau");
    expect(progress.attempts["masse-molaire-eau"]).toBe(1);
  });

  it("accepte la virgule décimale française", async () => {
    const c = await renderLesson("mole-definition");
    const input = c.querySelector<HTMLInputElement>("input")!;
    // Un élève francophone tape « 18,0 ». Refuser cette saisie serait un bug de localisation.
    await typeInto(input, "18,0");
    await click(buttonByText(c, fr.study.lesson.checkAction));
    expect(c.textContent ?? "").toContain(fr.study.lesson.correct);
  });

  it("affiche un message clair si la saisie n'est pas un nombre", async () => {
    const c = await renderLesson("mole-definition");
    const input = c.querySelector<HTMLInputElement>("input")!;
    await typeInto(input, "beaucoup");
    await click(buttonByText(c, fr.study.lesson.checkAction));
    // Aucune correction ne doit être déclenchée : ni « correct », ni « incorrect ».
    const t = c.textContent ?? "";
    expect(t).not.toContain(fr.study.lesson.correct);
    expect(t).not.toContain(fr.study.lesson.incorrect);
  });

  it("montre la méthode et le calcul réel quand l'élève le demande", async () => {
    const c = await renderLesson("mole-definition");
    await click(buttonByText(c, fr.study.lesson.showMethod));
    const t = c.textContent ?? "";
    expect(t).toContain(fr.study.lesson.methodLabel);
    // Le détail vient du moteur de masse molaire : 2 × H et 1 × O doivent y figurer.
    expect(t).toMatch(/2 × H/);
    expect(t).toMatch(/1 × O/);
    expect(t).toContain(fr.study.lesson.methodComputed);
  });

  it("affiche « leçon terminée » seulement quand tous les exercices sont réussis", async () => {
    const c = await renderLesson("mole-definition");
    expect(c.textContent ?? "").not.toContain(fr.study.lesson.completedBadge);

    const answers = ["18.0", "1.0", "14.6"]; // M(H₂O) ; 18 g / M ; 0,25 × M(NaCl)
    for (const [i, answer] of answers.entries()) {
      const input = c.querySelectorAll<HTMLInputElement>("input")[i]!;
      await typeInto(input, answer);
      const checks = [...c.querySelectorAll("button")].filter((b) =>
        (b.textContent ?? "").trim().includes(fr.study.lesson.checkAction),
      );
      await click(checks[i] ?? null);
    }

    const progress = await getProgress("mole-definition");
    expect(progress.solvedExerciseIds.length).toBe(3);
    expect(progress.completed).toBe(true);
    expect(c.textContent ?? "").toContain(fr.study.lesson.completedBadge);
  });

  it("affiche un message explicite pour une leçon inconnue, pas une page blanche", async () => {
    const c = await renderLesson("lecon-qui-nexiste-pas");
    expect(c.textContent ?? "").toContain(fr.study.lesson.notFoundTitle);
  });
});
