/**
 * Tests du layout permanent (`AppShell`) :
 * vérifie notamment la présence d'un lien HTML natif permanent « ← Site Arkanos »
 * vers `/index.html` dans la barre haute (desktop et mobile), non réécrit par le basename React Router.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { fr } from "@/i18n/fr";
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

async function mountShell(initialEntry: string, basename?: string): Promise<HTMLElement> {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const r = root;
  await act(async () => {
    r.render(
      <MemoryRouter basename={basename} initialEntries={[initialEntry]}>
        <AppShell>
          <div>Contenu test</div>
        </AppShell>
      </MemoryRouter>,
    );
  });
  return container;
}

describe("AppShell — barre haute et retour vers le site Arkanos", () => {
  it("affiche un unique lien HTML permanent « ← Site Arkanos » vers /index.html dans la barre haute", async () => {
    const c = await mountShell("/molecules/eau");
    const topbar = c.querySelector("header.topbar");
    expect(topbar).not.toBeNull();

    const backLinks = c.querySelectorAll("a[href='/index.html']");
    expect(backLinks).toHaveLength(1);

    const link = topbar!.querySelector("a.topbar__back") as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link!.getAttribute("href")).toBe("/index.html");
    expect(link!.textContent?.trim()).toBe(fr.nav.backToSite);
    expect(link!.getAttribute("target")).toBeNull();
    expect(link!.getAttribute("aria-current")).toBeNull();
    expect(link!.getAttribute("title")).toBe(fr.nav.backToSiteHint);
  });

  it("conserve href='/index.html' sans préfixe même sous basename='/nexus-lab/app'", async () => {
    const c = await mountShell("/nexus-lab/app/biolab", "/nexus-lab/app");
    const link = c.querySelector("header.topbar a.topbar__back") as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link!.getAttribute("href")).toBe("/index.html");
    // Un NavLink interne (ex. Accueil) est préfixé par le basename, contrairement au lien natif vers le site.
    const homeLink = c.querySelector("aside.sidebar nav a") as HTMLAnchorElement | null;
    expect(homeLink?.getAttribute("href")).toBe("/nexus-lab/app");
  });

  it("affiche la version et le statut réseau dans la barre haute sur toutes les routes", async () => {
    const c = await mountShell("/materiaux");
    const topbarText = c.querySelector("header.topbar")?.textContent ?? "";
    expect(topbarText).toContain("vtest");
    expect(topbarText).toContain(fr.status.online);
  });
});
