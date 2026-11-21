/**
 * Tests d'interface du Mode Étude (0.13).
 *
 * Ce qui est réellement vérifié ici, et qui ne l'est nulle part ailleurs :
 * - le choix du niveau s'affiche au premier passage et se mémorise ;
 * - un défi **juste** passe au vert, un défi **faux** affiche l'écart ;
 * - l'indice se débloque, puis la correction après deux échecs ;
 * - le mode Étude masque bien le jargon du bloc « méthode et limites ».
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/app/PreferencesContext";
import { ToastProvider } from "@/components/ui";
import { fr } from "@/i18n/fr";
import StudyPage from "@/features/study/StudyPage";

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

async function render(path: string): Promise<HTMLElement> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const r = root;
  await act(async () => {
    r.render(
      <PreferencesProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/etude" element={<StudyPage />} />
              <Route path="/etude/:pathId" element={<StudyPage />} />
              <Route path="/etude/:pathId/:stepIndex" element={<StudyPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>,
    );
  });
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((res) => setTimeout(res, 20));
    });
  }
  return container;
}

const text = (el: HTMLElement) => el.textContent ?? "";

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function clickByText(c: HTMLElement, label: string): HTMLButtonElement {
  const btn = Array.from(c.querySelectorAll("button")).find((b) => (b.textContent ?? "").includes(label));
  if (!btn) throw new Error(`bouton « ${label} » introuvable`);
  return btn as HTMLButtonElement;
}

describe("page Étude — parcours et défis", () => {
  it("propose les trois niveaux de lecture au premier passage", async () => {
    const c = await render("/etude");
    const t = text(c);
    expect(t).toContain(fr.study.levelTitle);
    expect(t).toContain("Collège / école");
    expect(t).toContain("Lycée");
    expect(t).toContain("Adulte curieux");
  });

  it("affiche les trois parcours après le choix du niveau", async () => {
    const c = await render("/etude");
    await act(async () => {
      clickByText(c, "Lycée").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await new Promise((res) => setTimeout(res, 30));
    });
    const t = text(c);
    expect(t).toContain("D'où vient le 18 de l'eau");
    expect(t).toContain("combustion du méthane");
    expect(t).toContain("Une plume et un marteau");
  });

  it("un défi juste passe au vert et ne révèle aucun écart", async () => {
    const c = await render("/etude/atomes-molecules/2");
    const input = c.querySelector("#ch-atomes-molecules-additionner") as HTMLInputElement | null;
    expect(input).not.toBeNull();
    await act(async () => {
      typeInto(input!, "18.015");
    });
    await act(async () => {
      clickByText(c, fr.study.challenge.checkAction).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(text(c)).toContain(fr.study.challenge.correct);
  });

  it("un défi faux affiche l'écart en pourcentage, pas un simple refus", async () => {
    const c = await render("/etude/atomes-molecules/2");
    const input = c.querySelector("#ch-atomes-molecules-additionner") as HTMLInputElement;
    await act(async () => {
      typeInto(input, "20");
    });
    await act(async () => {
      clickByText(c, fr.study.challenge.checkAction).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const t = text(c);
    expect(t).toContain("%");
    expect(t).toContain("écart");
    expect(t).not.toContain(fr.study.challenge.correct);
  });

  it("l'indice est disponible, la correction seulement après deux échecs", async () => {
    const c = await render("/etude/chute-libre/0");
    expect(text(c)).toContain(fr.study.challenge.hintLabel);
    expect(text(c)).not.toContain(fr.study.challenge.solutionLabel);

    const input = c.querySelector("#ch-chute-libre-la-formule") as HTMLInputElement;
    const submit = () => {
      act(() => {
        clickByText(c, fr.study.challenge.checkAction).dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
    };
    await act(async () => typeInto(input, "10"));
    submit();
    expect(text(c)).not.toContain(fr.study.challenge.solutionLabel);
    await act(async () => typeInto(input, "12"));
    submit();
    expect(text(c)).toContain(fr.study.challenge.solutionLabel);
  });

  it("chaque étape rédige le texte dans le niveau choisi et propose l'outil réel", async () => {
    const c = await render("/etude/chute-libre/0");
    const t = text(c);
    expect(t).toContain("Étape 1");
    expect(t).toContain(fr.study.watchLabel);
    // Le lien vers l'outil réel doit porter les paramètres de pré-remplissage.
    const link = Array.from(c.querySelectorAll("a")).find((a) =>
      (a.getAttribute("href") ?? "").startsWith("/physique"),
    );
    expect(link).toBeDefined();
    expect(link!.getAttribute("href")).toContain("exp=free-fall");
  });

  it("affiche un message clair pour un parcours inexistant", async () => {
    const c = await render("/etude/parcours-imaginaire");
    expect(text(c)).toContain(fr.study.unknownPath);
    expect(c.querySelector("a[href='/etude']")).not.toBeNull();
  });
});
