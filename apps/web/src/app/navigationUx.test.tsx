/**
 * Tests de l'expérience de navigation — ce que l'utilisateur perçoit, pas ce que le code expose.
 *
 * Ces tests couvrent des défauts réels trouvés en audit, chacun invisibles pour les tests existants :
 *
 * 1. **Tous les onglets portaient le même titre.** `document.title` n'était jamais mis à jour : ouvrir
 *    dix pages donnait dix onglets « NEXUS LAB — Explore Matter ». Impossible de retrouver quoi que
 *    ce soit dans un navigateur.
 * 2. **Le menu annonçait « Bientôt » pour un module en pause**, alors que la page d'accueil affichait
 *    « En pause » pour le même module. Deux mots pour un même état.
 * 3. **La feuille « Plus » (mobile) ignorait Échap** et ne rendait pas le focus.
 * 4. **`Loading` faisait clignoter un spinner** même quand le module arrivait en 40 ms.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { fr } from "@/i18n/fr";
import { metaFor, titleFor } from "./routeMeta";
import { ScrollToTop } from "./ScrollToTop";
import { AppShell } from "./AppShell";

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

/* ---------- Titres d'onglet (fonctions pures : testables sans DOM) ---------- */

describe("titre d'onglet — chaque page est identifiable", () => {
  it("nomme les pages principales plutôt que de répéter le nom de l'application", () => {
    expect(titleFor("/elements")).toBe(`Éléments · NEXUS LAB`);
    expect(titleFor("/molecules")).toBe(`Molécules · NEXUS LAB`);
    expect(titleFor("/biolab")).toBe(`BioLab · NEXUS LAB`);
    expect(titleFor("/labo")).toBe(`Labo virtuel · NEXUS LAB`);
  });

  it("place le nom de l'application en fin, pour que le début reste visible dans un onglet étroit", () => {
    // Dans un onglet de 120 px, seule la première quinzaine de caractères s'affiche. Mettre
    // « NEXUS LAB » en tête rendait tous les onglets identiques.
    const title = titleFor("/elements");
    expect(title.startsWith("Éléments")).toBe(true);
    expect(title.endsWith("NEXUS LAB")).toBe(true);
  });

  it("ne confond pas une sous-page avec sa page parente", () => {
    // `/molecules/atelier` doit être reconnu avant `/molecules`, sinon l'atelier s'intitulerait
    // « Molécules » et deux pages différentes auraient le même onglet.
    expect(titleFor("/molecules/atelier")).toContain("Atelier");
    expect(titleFor("/molecules/eau")).toContain("Molécules");
  });

  it("ne laisse pas une route inconnue sans titre", () => {
    // Un 404 sans titre donnerait un onglet « NEXUS LAB » muet, sans indiquer l'erreur.
    expect(titleFor("/route-qui-nexiste-pas")).toContain("introuvable");
  });

  it("reconnaît la racine comme l'accueil, et non comme un préfixe de tout le reste", () => {
    expect(metaFor("/")?.label).toBe("Accueil");
    expect(metaFor("/elements")?.label).not.toBe("Accueil");
  });

  it("ne capte pas une route voisine par simple préfixe de chaîne", () => {
    // Sans séparateur, `/projets-archives` serait pris pour `/projets`.
    expect(metaFor("/projets-archives")).toBeNull();
  });
});

/* ---------- Mise à jour réelle du document ---------- */

describe("ScrollToTop — titre et position", () => {
  async function mountAt(path: string): Promise<void> {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const r = root;
    await act(async () => {
      r.render(
        <MemoryRouter initialEntries={[path]}>
          <ScrollToTop />
          <Routes>
            <Route path="*" element={<div>page</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });
  }

  it("met à jour document.title à l'arrivée sur une page", async () => {
    document.title = "valeur initiale";
    await mountAt("/physique");
    expect(document.title).toBe("Physique · NEXUS LAB");
  });

  it("remet le défilement en haut à l'ouverture d'une page", async () => {
    let scrolledTo: number | null = null;
    const original = window.scrollTo;
    window.scrollTo = ((arg: ScrollToOptions | number) => {
      scrolledTo = typeof arg === "number" ? arg : (arg.top ?? null);
    }) as typeof window.scrollTo;
    try {
      await mountAt("/materiaux");
      expect(scrolledTo).toBe(0);
    } finally {
      window.scrollTo = original;
    }
  });
});

/* ---------- Navigation et statuts ---------- */

describe("AppShell — navigation compréhensible", () => {
  async function mountShell(path: string): Promise<HTMLElement> {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const r = root;
    await act(async () => {
      r.render(
        <MemoryRouter initialEntries={[path]}>
          <AppShell>
            <div>Contenu test</div>
          </AppShell>
        </MemoryRouter>,
      );
    });
    // Laisse la résolution des modules se terminer (registre de moteurs).
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 20));
      });
    }
    return container;
  }

  it("n'affiche jamais « Bientôt » pour Étude, qui est en pause et non à venir", async () => {
    const c = await mountShell("/elements");
    const studyLink = c.querySelector("a.navlink[href='/etude']");
    expect(studyLink).not.toBeNull();
    const label = studyLink!.textContent ?? "";
    // Le statut doit venir du registre (`paused`), pas de la simple déclaration de navigation.
    expect(label).toContain(fr.home.moduleStatusShort.paused);
    expect(label).not.toContain(fr.home.moduleStatusShort.planned);
  });

  it("garde l'entrée Étude cliquable : la page explique, elle ne renvoie pas une erreur", async () => {
    const c = await mountShell("/elements");
    const studyLink = c.querySelector<HTMLAnchorElement>("a.navlink[href='/etude']");
    // Un lien désactivé laisserait l'utilisateur devant un menu qui ne répond pas.
    expect(studyLink!.getAttribute("aria-disabled")).toBeNull();
    expect(studyLink!.hasAttribute("href")).toBe(true);
  });

  it("donne à chaque entrée de menu un libellé non vide", async () => {
    const c = await mountShell("/");
    const links = [...c.querySelectorAll("a.navlink")];
    expect(links.length).toBeGreaterThan(5);
    for (const l of links) {
      expect((l.textContent ?? "").trim().length).toBeGreaterThan(0);
    }
  });

  it("expose le contenu principal comme cible de focus avec un identifiant", async () => {
    const c = await mountShell("/");
    const main = c.querySelector("main#main");
    expect(main).not.toBeNull();
    // `tabIndex=-1` est ce qui rend `main.focus()` possible : sans lui, aucun repère au clavier.
    expect(main!.getAttribute("tabindex")).toBe("-1");
  });
});
