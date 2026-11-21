/**
 * Tests de la mise en pause du mode Étude (décision produit du 2026-11-15).
 *
 * Une pause est un état dangereux à tester mal, parce qu'il est silencieux : si quelqu'un remet
 * `available: true` ou `status: "available"` sans y penser, rien ne casse — la fonction revient
 * simplement en ligne. Ces tests rendent ce retour **visible** : ils échouent si la pause est levée
 * par inadvertance, et ils échouent aussi si la pause efface du code.
 *
 * Ce qui est vérifié ici :
 * - le module est déclaré `paused` et n'est jamais résolu comme `available` ;
 * - l'entrée de navigation existe toujours (donc réactivable) mais n'est plus accessible ;
 * - la route `/etude` affiche une explication, pas une 404 ni les parcours ;
 * - le code des parcours (`StudyPage`) existe toujours et reste fonctionnel : la pause n'a rien
 *   supprimé.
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

describe("mode Étude — mise en pause réversible", () => {
  it("le module est déclaré en pause et n'est jamais résolu comme disponible", async () => {
    const study = MODULES.find((m) => m.id === "study");
    expect(study).toBeDefined();
    expect(study!.status).toBe("paused");

    const engines = await engineRegistry.manifests();
    const resolved = resolveModules(engines, fullCaps).find((r) => r.manifest.id === "study")!;
    // Une pause est un état voulu : elle ne doit pas être écrasée par la résolution d'exécution,
    // même sur un appareil où tous les moteurs et toutes les capacités sont présents.
    expect(resolved.status).toBe("paused");
    expect(resolved.missingEngines).toEqual([]);
    expect(resolved.missingPlatform).toEqual([]);
  });

  it("le module reste déclaré dans la navigation, mais l'accès est retiré", () => {
    const entry = NAV_ITEMS.find((n) => n.to === "/etude");
    // L'entrée n'est pas supprimée : c'est ce qui rend la réactivation triviale.
    expect(entry).toBeDefined();
    expect(entry!.key).toBe("study");
    expect(entry!.available).toBe(false);
  });

  it("la route /etude explique la pause au lieu d'afficher les parcours ou une 404", async () => {
    const c = await render(<StudyPausedNotice />);
    const t = c.textContent ?? "";
    expect(t).toContain(fr.study.paused.title);
    expect(t).toContain(fr.study.paused.why);
    expect(t).toContain(fr.study.paused.whyTitle);
    expect(t).toContain(fr.study.paused.what);
    // Surtout pas le contenu des parcours : on ne doit pas pouvoir les consulter par cette route.
    expect(t).not.toContain(fr.study.levelTitle);
  });

  it("le code des parcours n'a pas été supprimé : StudyPage fonctionne toujours", async () => {
    const c = await render(<StudyPage />);
    const t = c.textContent ?? "";
    // Le choix du niveau est le premier écran des parcours. Il doit toujours s'afficher quand le
    // composant est monté directement — c'est la preuve que la pause n'a rien détruit.
    expect(t).toContain(fr.study.levelTitle);
  });

  it("un module en pause n'est jamais présenté comme « à venir » ni « disponible »", () => {
    // Les libellés doivent exister pour ce statut, sinon l'interface affiche « undefined ».
    expect(fr.home.moduleStatusShort.paused).toBeTruthy();
    expect(fr.settings.moduleStatus.paused).toBeTruthy();
    expect(fr.home.moduleStatusShort.paused).not.toBe(fr.home.moduleStatusShort.planned);
    expect(fr.home.moduleStatusShort.paused).not.toBe(fr.home.moduleStatusShort.available);
  });
});
