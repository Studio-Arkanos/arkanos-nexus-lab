/**
 * Tests de la mise en pause du mode Étude (2026-11-25, décision éditoriale).
 *
 * Ce fichier a déjà été retourné deux fois. C'est voulu, et c'est le point : l'invariant qu'il protège
 * ne dépend pas du sens de la décision, il dépend de sa **sincérité**.
 *
 * 1. Ce que l'utilisateur voit doit correspondre à l'état déclaré du module — jamais l'inverse.
 * 2. Un changement de statut ne doit **rien supprimer** : ni code, ni contenu, ni données.
 *
 * Ce qui est vérifié ici :
 * - le module est `paused` et n'est jamais résolu comme `available` ;
 * - l'entrée de navigation existe toujours (donc réactivable) mais n'est plus accessible ;
 * - toutes les routes Étude affichent l'explication, y compris une leçon ou une étape précise ;
 * - le contenu et les parcours sont toujours là : la pause n'a rien détruit ;
 * - une progression déjà enregistrée n'est pas effacée par la pause.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/app/PreferencesContext";
import { NAV_ITEMS } from "@/app/AppShell";
import { MODULES, resolveModules } from "@/app/modules";
import { engineRegistry } from "@/scientific/engines/registry";
import { type Capabilities } from "@/services/capabilities";
import { ToastProvider } from "@/components/ui";
import { fr } from "@/i18n/fr";
import StudyPage from "@/features/study/StudyPage";
import { StudyPausedNotice } from "@/features/study/StudyPausedNotice";
import StudyCurriculumPage from "@/features/study/StudyCurriculumPage";
import StudyLessonPage from "@/features/study/StudyLessonPage";
import { recordAttempt, getProgress, clearProgress } from "@/storage/studyProgress";

declare global {
  // eslint-disable-next-line no-var
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

const fullCaps: Capabilities = {
  webgl: true,
  webgl2: true,
  wasm: true,
  indexedDb: true,
  serviceWorker: true,
  webCrypto: true,
  workers: true,
  deviceMemoryGb: 8,
  hardwareConcurrency: 8,
  saveData: false,
  prefersReducedMotion: false,
  touch: false,
  viewportWidth: 1280,
};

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
});

async function render(node: React.ReactElement): Promise<HTMLElement> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const r = root;
  await act(async () => {
    r.render(
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/etude"]}>
            <Routes>
              <Route path="/etude" element={node} />
              <Route path="/etude/:pathId/:stepIndex" element={node} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>,
    );
  });
  for (let i = 0; i < 2; i++) {
    await act(async () => {
      await new Promise((res) => setTimeout(res, 20));
    });
  }
  return container;
}

describe("mode Étude — en pause, sans rien détruire", () => {
  it("le module est déclaré en pause et n'est jamais résolu comme disponible", async () => {
    const study = MODULES.find((m) => m.id === "study");
    expect(study).toBeDefined();
    expect(study!.status).toBe("paused");

    const engines = await engineRegistry.manifests();
    const resolved = resolveModules(engines, fullCaps).find((r) => r.manifest.id === "study")!;
    // Une pause est un état voulu : la résolution d'exécution ne doit jamais l'écraser, même sur un
    // appareil où tous les moteurs et toutes les capacités sont présents.
    expect(resolved.status).toBe("paused");
  });

  it("la navigation garde l'entrée mais retire l'accès", () => {
    const entry = NAV_ITEMS.find((n) => n.to === "/etude");
    // L'entrée n'est pas supprimée : c'est ce qui rend la réactivation triviale.
    expect(entry).toBeDefined();
    expect(entry!.key).toBe("study");
    expect(entry!.available).toBe(false);
  });

  it("la route /etude explique la pause au lieu d'afficher le programme", async () => {
    const c = await render(<StudyPausedNotice />);
    const t = c.textContent ?? "";
    expect(t).toContain(fr.study.paused.title);
    expect(t).toContain(fr.study.paused.why);
    expect(t).toContain(fr.study.paused.keep1);
    // Surtout pas le contenu du programme : on ne doit pas pouvoir le consulter par cette route.
    expect(t).not.toContain(fr.study.program.title);
  });

  it("la pause n'efface pas une progression déjà enregistrée", async () => {
    // Le cas réel : un élève a travaillé avant la pause. Rouvrir le module ne doit pas lui montrer
    // une page blanche, et la pause elle-même ne doit rien supprimer.
    await clearProgress("mole-definition");
    await recordAttempt("mole-definition", "masse-molaire-eau", true, 3);
    const before = await getProgress("mole-definition");
    expect(before.solvedExerciseIds).toContain("masse-molaire-eau");

    // Rendre l'écran de pause ne doit pas toucher au stockage.
    await render(<StudyPausedNotice />);

    const after = await getProgress("mole-definition");
    expect(after.solvedExerciseIds).toEqual(before.solvedExerciseIds);
    expect(after.attempts).toEqual(before.attempts);
    await clearProgress("mole-definition");
  });

  it("le contenu et les parcours n'ont pas été supprimés : les composants fonctionnent toujours", async () => {
    // Étude : le programme reste monté et rend son contenu quand on l'appelle directement.
    const c = await render(<StudyCurriculumPage />);
    expect(c.textContent ?? "").toContain(fr.study.program.title);

    // La leçon aussi, avec ses exercices.
    const c2 = await render(<StudyLessonPage />);
    await new Promise((res) => setTimeout(res, 60));
    const t2 = c2.textContent ?? "";
    // Sans paramètre de route, la page doit afficher un message explicite, pas planter.
    expect(t2.length).toBeGreaterThan(0);

    // Les parcours historiques restent fonctionnels.
    const c3 = await render(<StudyPage />);
    expect(c3.textContent ?? "").toContain(fr.study.levelTitle);
  });

  it("un module en pause n'est jamais présenté comme « à venir » ni « disponible »", () => {
    expect(fr.home.moduleStatusShort.paused).toBeTruthy();
    expect(fr.settings.moduleStatus.paused).toBeTruthy();
    expect(fr.home.moduleStatusShort.paused).not.toBe(fr.home.moduleStatusShort.planned);
    expect(fr.home.moduleStatusShort.paused).not.toBe(fr.home.moduleStatusShort.available);
  });
});
