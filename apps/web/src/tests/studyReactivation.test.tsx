/**
 * Tests de la réactivation du mode Étude (pause levée après écriture d'un contenu vérifié).
 *
 * Historique utile : ce fichier vérifiait la **pause**. Il est retourné, pas supprimé, parce que
 * l'invariant à protéger n'a pas changé de nature — il s'est inversé. Ce qui reste vrai dans les
 * deux sens : l'état du module doit correspondre exactement à ce que voit l'utilisateur, et
 * **aucune fonction ne doit disparaître** lors d'un changement de statut.
 *
 * Ce qui est vérifié ici :
 * - le module est `available` et se résout comme tel sur un appareil complet ;
 * - l'entrée de navigation est de nouveau accessible ;
 * - la route `/etude` affiche le programme de chimie, pas une 404 ni l'écran de pause ;
 * - les domaines non rédigés sont annoncés « à venir » plutôt que laissés vides ;
 * - les parcours historiques (`StudyPage`) sont toujours fonctionnels : rien n'a été détruit.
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

describe("mode Étude — réactivation avec contenu vérifié", () => {
  it("le module est disponible et se résout comme tel sur un appareil complet", async () => {
    const study = MODULES.find((m) => m.id === "study");
    expect(study).toBeDefined();
    expect(study!.status).toBe("available");

    const engines = await engineRegistry.manifests();
    const resolved = resolveModules(engines, fullCaps).find((r) => r.manifest.id === "study")!;
    expect(resolved.status).toBe("available");
    expect(resolved.missingEngines).toEqual([]);
    expect(resolved.missingPlatform).toEqual([]);
  });

  it("Étude reste disponible sur une machine sans WebGL ni mémoire graphique", async () => {
    const engines = await engineRegistry.manifests();
    const weakMachine: Capabilities = { ...fullCaps, webgl: false, webgl2: false, deviceMemoryGb: 1, hardwareConcurrency: 2 };
    const resolved = resolveModules(engines, weakMachine).find((r) => r.manifest.id === "study")!;
    // Invariant volontaire : lire un cours de chimie ne doit dépendre d'aucune capacité graphique.
    // C'est ce qui rend le module utilisable sur un poste ancien (Windows 8 + Opera 109) ou une
    // tablette d'entrée de gamme — la cible réelle de l'usage scolaire.
    expect(resolved.status).toBe("available");
    expect(resolved.missingPlatform).toEqual([]);
  });

  it("la navigation donne de nouveau accès à /etude", () => {
    const entry = NAV_ITEMS.find((n) => n.to === "/etude");
    expect(entry).toBeDefined();
    expect(entry!.key).toBe("study");
    expect(entry!.available).toBe(true);
  });

  it("la route /etude affiche le programme, pas l'écran de pause ni une 404", async () => {
    const c = await render(<StudyCurriculumPage />);
    const t = c.textContent ?? "";
    expect(t).toContain(fr.study.program.title);
    expect(t).toContain(fr.study.program.intro);
    // La pause est levée : cet écran ne doit plus s'afficher sur la route principale.
    expect(t).not.toContain(fr.study.paused.title);
  });

  it("les domaines non rédigés sont annoncés « à venir » plutôt que laissés vides", async () => {
    const c = await render(<StudyCurriculumPage />);
    const t = c.textContent ?? "";
    const soonCount = t.split(fr.study.program.soonBadge).length - 1;
    expect(soonCount).toBeGreaterThanOrEqual(3);
    expect(t).toContain(fr.study.program.soonHint);
  });

  it("les parcours historiques n'ont pas été supprimés : StudyPage fonctionne toujours", async () => {
    const c = await render(<StudyPage />);
    const t = c.textContent ?? "";
    // Le choix du niveau est le premier écran des parcours. Il doit toujours s'afficher quand le
    // composant est monté directement — preuve que la réactivation n'a rien détruit.
    expect(t).toContain(fr.study.levelTitle);
  });

  it("l'écran de pause reste implémenté, pour un usage ultérieur éventuel", async () => {
    const c = await render(<StudyPausedNotice />);
    expect(c.textContent ?? "").toContain(fr.study.paused.title);
  });

  it("le statut « paused » reste un libellé connu de l'interface", () => {
    // Même si plus aucun module n'est en pause, le statut doit rester traduit : sinon un futur
    // passage en pause afficherait « undefined ».
    expect(fr.home.moduleStatusShort.paused).toBeTruthy();
    expect(fr.settings.moduleStatus.paused).toBeTruthy();
    expect(fr.home.moduleStatusShort.paused).not.toBe(fr.home.moduleStatusShort.planned);
    expect(fr.home.moduleStatusShort.paused).not.toBe(fr.home.moduleStatusShort.available);
  });
});
