/**
 * Tests d'interface de l'Atlas biologique (0.14).
 *
 * Ce qui compte ici, et qui ne peut pas être vérifié par un test de données :
 * - le schéma existant reste accessible (aucune régression) ;
 * - la galerie s'ouvre, affiche les ressources et la provenance ;
 * - une ressource affichée porte TOUJOURS sa licence visible ;
 * - l'état vide et l'état « en attente » sont explicites.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/app/PreferencesContext";
import { ToastProvider } from "@/components/ui";
import { fr } from "@/i18n/fr";
import { BioAtlasTab } from "@/features/biolab/BioAtlasTab";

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
});

async function render(): Promise<HTMLElement> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const r = root;
  await act(async () => {
    r.render(
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter>
            <BioAtlasTab />
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>,
    );
  });
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((res) => setTimeout(res, 25));
    });
  }
  return container;
}

const text = (el: HTMLElement) => el.textContent ?? "";

function clickByText(c: HTMLElement, label: string) {
  const btn = Array.from(c.querySelectorAll("button")).find((b) => (b.textContent ?? "").includes(label));
  if (!btn) throw new Error(`bouton « ${label} » introuvable`);
  return btn as HTMLButtonElement;
}

describe("Atlas biologique — intégration à BioLab", () => {
  it("ouvre l'onglet Schéma interactif par défaut et ne casse pas l'existant", async () => {
    const c = await render();
    const t = text(c);
    expect(t).toContain(fr.biolab.atlas.cellSectionTitle);
    expect(t).toContain(fr.biolab.atlas.schemaModeLabel);
    expect(t).toContain(fr.biolab.atlas.atlasVisualTitle);
  });

  it("bascule vers la galerie et liste les ressources vérifiées", async () => {
    const c = await render();
    await act(async () => {
      clickByText(c, fr.biolab.atlas.atlasVisualTitle).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((res) => setTimeout(res, 30));
    });
    const t = text(c);
    expect(t).toContain(fr.biolab.atlas.libraryTitle);
    // La galerie est filtrée sur l'organite sélectionné dans le schéma (la membrane par défaut) :
    // elle ne présente donc que les ressources rattachées, ce qui évite un catalogue fourre-tout.
    expect(t).toContain("Membrane plasmique");
    // La licence doit être visible sans ouvrir la fiche : c'est la licence, pas un détail.
    expect(t).toContain("CC BY 3.0");
  });

  it("affiche la provenance complète quand une ressource est sélectionnée", async () => {
    const c = await render();
    await act(async () => {
      clickByText(c, fr.biolab.atlas.atlasVisualTitle).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((res) => setTimeout(res, 30));
    });
    const card = Array.from(c.querySelectorAll("button.atlas-card")).find((b) =>
      (b.textContent ?? "").includes("Membrane plasmique"),
    );
    expect(card).toBeDefined();
    await act(async () => {
      card!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const t = text(c);
    expect(t).toContain(fr.biolab.atlas.provenance.license);
    expect(t).toContain(fr.biolab.atlas.provenance.author);
    expect(t).toContain(fr.biolab.atlas.provenance.verifiedOn);
    expect(t).toContain("CC BY 3.0");
    // Servier Medical Art doit être crédité nommément : c'est la condition de la licence CC BY.
    expect(t).toContain("Servier");
    // Le crédit et les limites doivent être affichés, pas seulement stockés.
    expect(t).toContain(fr.biolab.atlas.provenance.credit);
    expect(t).toContain(fr.biolab.atlas.provenance.limits);
  });

  it("signale explicitement les sources examinées mais non intégrées", async () => {
    const c = await render();
    await act(async () => {
      clickByText(c, fr.biolab.atlas.atlasVisualTitle).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((res) => setTimeout(res, 30));
    });
    const t = text(c);
    expect(t).toContain(fr.biolab.atlas.pendingTitle);
    expect(t).toContain(fr.biolab.atlas.pendingIntro);
  });

  it("une recherche sans résultat affiche un état vide explicite, pas une grille silencieuse", async () => {
    const c = await render();
    await act(async () => {
      clickByText(c, fr.biolab.atlas.atlasVisualTitle).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((res) => setTimeout(res, 30));
    });
    const input = c.querySelector("#atlas-q") as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, "zzzz-introuvable");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await act(async () => {
      await new Promise((res) => setTimeout(res, 30));
    });
    expect(text(c)).toContain(fr.biolab.atlas.noResult);
  });
});
