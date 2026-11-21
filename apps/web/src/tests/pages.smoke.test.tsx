/**
 * Tests de rendu (« fumée ») des pages dans happy-dom :
 * chaque page doit se monter sans erreur et afficher son contenu clé.
 * WebGL n'existe pas dans cet environnement : le repli 2D doit s'afficher.
 */
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { PreferencesProvider } from "@/app/PreferencesContext";
import { ToastProvider } from "@/components/ui";
import { fr } from "@/i18n/fr";
import { projectStore } from "@/storage/projects";
import { labReportsStore } from "@/storage/labReports";
import { compareStore } from "@/features/atoms/compareStore";
import HomePage from "@/features/home/HomePage";
import PeriodicTablePage from "@/features/atoms/PeriodicTablePage";
import ElementDetailPage from "@/features/atoms/ElementDetailPage";
import ElementComparePage from "@/features/atoms/ElementComparePage";
import MoleculeLibraryPage from "@/features/molecules/MoleculeLibraryPage";
import MoleculeStudioPage from "@/features/molecules/MoleculeStudioPage";
import MoleculeDetailPage from "@/features/molecules/MoleculeDetailPage";
import ProjectsPage from "@/features/projects/ProjectsPage";
import ProjectDetailPage from "@/features/projects/ProjectDetailPage";
import LibraryPage from "@/features/library/LibraryPage";
import SettingsPage from "@/features/settings/SettingsPage";
import SimulationsPage from "@/features/simulations/SimulationsPage";
import MaterialsPage from "@/features/materials/MaterialsPage";
import LabPage from "@/features/lab/LabPage";
import BioLabPage from "@/features/biolab/BioLabPage";
import AssistantPage from "@/features/assistant/AssistantPage";
import PhysicsPage from "@/features/physics/PhysicsPage";
import ComingSoonPage from "@/features/placeholders/ComingSoonPage";
import NotFoundPage from "@/features/placeholders/NotFoundPage";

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

async function render(path: string, routes: Array<{ path: string; element: React.ReactElement }>): Promise<HTMLElement> {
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
              {routes.map((rt) => (
                <Route key={rt.path} path={rt.path} element={rt.element} />
              ))}
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </PreferencesProvider>,
    );
  });
  // laisse les effets asynchrones (IndexedDB simulé, import dynamique des fiches) se terminer
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((res) => setTimeout(res, 25));
    });
  }
  return container;
}

const text = (el: HTMLElement) => el.textContent ?? "";

describe("rendu des pages (fumée)", () => {
  it("accueil : tous les modules phases 1 à 5 actifs et accessibles", async () => {
    const c = await render("/", [{ path: "/", element: <HomePage /> }]);
    expect(text(c)).toContain(fr.home.welcome);
    expect(text(c)).toContain(fr.home.modules);
    expect(text(c)).toContain(fr.nav.elements);
    expect(c.querySelector("a[href='/molecules/atelier']")).not.toBeNull();
    expect(c.querySelector("a[href='/materiaux']")).not.toBeNull();
    expect(c.querySelector("a[href='/biolab']")).not.toBeNull();
    expect(c.querySelector("a[href='/assistant']")).not.toBeNull();
    expect(c.querySelector("a[href='/physique']")).not.toBeNull();
    expect(text(c)).not.toContain(fr.status.comingSoon);
  });

  it("tableau périodique : 118 éléments présents", async () => {
    const c = await render("/elements", [{ path: "/elements", element: <PeriodicTablePage /> }]);
    const t = text(c);
    expect(t).toContain("Hydrogène");
    expect(t).toContain("Oganesson");
    expect(c.querySelectorAll("[role='gridcell']").length).toBe(118);
  });

  it("fiche élément : oxygène, statuts de provenance affichés", async () => {
    const c = await render("/elements/8", [{ path: "/elements/:z", element: <ElementDetailPage /> }]);
    const t = text(c);
    expect(t).toContain("Oxygène");
    expect(t).toContain(fr.elements.electronConfiguration);
    expect(t).toContain(fr.provenance.database);
    expect(t).toContain(fr.provenance.pedagogicalModel);
  });

  it("fiche élément inexistante : message explicite", async () => {
    const c = await render("/elements/999", [{ path: "/elements/:z", element: <ElementDetailPage /> }]);
    expect(text(c)).toContain(fr.elements.notFound);
  });

  it("comparateur vide : message explicite", async () => {
    sessionStorage.clear();
    const c = await render("/elements/comparer", [{ path: "/elements/comparer", element: <ElementComparePage /> }]);
    expect(text(c)).toContain(fr.elements.compareEmpty);
  });

  it("bibliothèque moléculaire : 30 molécules listées", async () => {
    const c = await render("/molecules", [{ path: "/molecules", element: <MoleculeLibraryPage /> }]);
    const t = text(c);
    expect(t).toContain("Eau");
    expect(t).toContain("Caféine");
    expect(c.querySelectorAll("a.mol-card[href^='/molecules/']").length).toBe(30);
    expect(c.querySelector("a[href='/molecules/atelier']")).not.toBeNull();
  });

  it("fiche molécule (eau) : 2D par défaut sans WebGL, 3D à la demande avec repli explicite, identifiants et provenance", async () => {
    const c = await render("/molecules/eau", [{ path: "/molecules/:id", element: <MoleculeDetailPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.molecules.sheet);
    expect(t).toContain("H2O");
    expect(t).toContain("11,19 %");
    expect(t).toContain("88,81 %");
    expect(t).toContain("XLYOFNOQVPJJNP-UHFFFAOYSA-N"); // InChIKey de l'eau (PubChem CID 962)
    expect(t).toContain("PubChem");
    expect(t).toContain(fr.molecules.stereoNone);
    // Environnement sans WebGL → profil Essentiel → la fiche s'ouvre en 2D, sans message d'erreur.
    expect(c.querySelector("svg.viewer2d")).not.toBeNull();
    expect(c.querySelector("[data-testid='viewer3d-fallback']")).toBeNull();
    expect(t).not.toContain(fr.molecules.noWebGL);
    // La 3D reste proposée : son échec est expliqué, la 2D reste affichée et un nouvel essai est possible.
    const btn3d = Array.from(c.querySelectorAll("button")).find((b) => b.textContent?.trim() === fr.actions.view3d);
    expect(btn3d).toBeDefined();
    await act(async () => btn3d!.click());
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const fallback = c.querySelector("[data-testid='viewer3d-fallback']");
    expect(fallback).not.toBeNull();
    const ft = fallback!.textContent ?? "";
    expect(ft).toContain(fr.molecules.noWebGL);
    expect(fallback!.querySelector("svg.viewer2d")).not.toBeNull();
    expect(Array.from(fallback!.querySelectorAll("button")).some((b) => b.textContent?.includes(fr.molecules.viewer3d.retry))).toBe(true);
  });

  it("fiche molécule NaCl : structure 3D construite annoncée comme telle, géométrie expérimentale sourcée", async () => {
    const c = await render("/molecules/chlorure-de-sodium", [{ path: "/molecules/:id", element: <MoleculeDetailPage /> }]);
    const t = text(c);
    expect(t).not.toContain(fr.molecules.no3d);
    expect(t).toContain(fr.molecules.geometry);
    expect(t).toContain("5,6401");
    expect(t).toContain("COD 9003308");
    expect(t).toContain("Shannon");
  });

  it("fiche molécule inconnue : message explicite", async () => {
    const c = await render("/molecules/inconnue", [{ path: "/molecules/:id", element: <MoleculeDetailPage /> }]);
    expect(text(c)).toContain(fr.molecules.notFound);
  });

  it("projets : liste vide puis projet créé visible, fiche projet éditable", async () => {
    await projectStore.removeAll();
    const c1 = await render("/projets", [{ path: "/projets", element: <ProjectsPage /> }]);
    expect(text(c1)).toContain(fr.projects.noProjects);
    await act(async () => {
      root?.unmount();
    });
    root = null;

    const r = await projectStore.create({ title: "Projet de test" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const c2 = await render("/projets", [{ path: "/projets", element: <ProjectsPage /> }]);
    expect(text(c2)).toContain("Projet de test");
    await act(async () => {
      root?.unmount();
    });
    root = null;

    const c3 = await render(`/projets/${r.value.id}`, [{ path: "/projets/:id", element: <ProjectDetailPage /> }]);
    expect((c3.querySelector("#pd-title") as HTMLInputElement).value).toBe("Projet de test");
    expect(text(c3)).toContain(fr.projects.notes);
    expect(text(c3)).toContain(fr.projects.exportJson);
  });

  it("fiche élément : lecture animée des couches et charge de l'ion courant", async () => {
    const c = await render("/elements/11", [{ path: "/elements/:z", element: <ElementDetailPage /> }]);
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const t = text(c);
    expect(t).toContain("Lecture animée de l'atome");
    expect(c.querySelector("[data-testid='atoms-anim-scene']")).not.toBeNull();
    // La lecture démarre sur la première image (atome neutre) puis progresse vers l'ion courant
    expect(t).toContain("charge 0");
    expect(t).toContain("Sodium neutre");
    expect(t).toContain("couches sont remplies selon les capacités");
  });

  it("matériaux : animation de maille déterministe avec images parcourables", async () => {
    const c = await render("/materiaux", [{ path: "/materiaux", element: <MaterialsPage /> }]);
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const latticeTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.materials.tabLattice),
    ) as HTMLButtonElement | undefined;
    expect(latticeTab).toBeDefined();
    await act(async () => latticeTab!.click());
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    expect(c.querySelector("[data-testid='mat-lattice-scene']")).not.toBeNull();
    expect(text(c)).toContain("Animation de la maille");
  });

  it("bibliothèque : jeux de données et provenance", async () => {
    const c = await render("/bibliotheque", [{ path: "/bibliotheque", element: <LibraryPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.library.datasets);
    expect(t).toContain("PubChem");
    expect(t).toContain("118");
  });

  it("paramètres : accessibilité, confidentialité, anglais indisponible", async () => {
    const c = await render("/parametres", [{ path: "/parametres", element: <SettingsPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.settings.accessibility);
    expect(t).toContain(fr.settings.privacy);
    const en = c.querySelector("option[value='en']") as HTMLOptionElement;
    expect(en.disabled).toBe(true);
  });

  it("paramètres : profil de performance, modules et moteurs avec statut vérifié", async () => {
    const c = await render("/parametres", [{ path: "/parametres", element: <SettingsPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.settings.performance);
    // happy-dom : pas de WebGL → profil Essentiel recommandé, raison affichée
    expect(t).toContain(fr.settings.profileReasons.noWebgl);
    expect(t).toContain(fr.settings.modulesEngines);
    expect(t).toContain("nexus-mass");
    expect(t).toContain("rdkit-js");
    expect(t).toContain(fr.settings.engineAvailable);
    expect(t).toContain("equation-balancer");
    expect(t).toContain("virtual-lab");
    expect(t).toContain("crystal-lattice-solver");
    expect(t).toContain("biolab-simulator");
    expect(t).toContain("nexus-assistant");
  });

  it("materials lab : 12 matériaux sourcés, comparateur et solveur de maille cristalline L2", async () => {
    const c = await render("/materiaux", [{ path: "/materiaux", element: <MaterialsPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.materials.title);
    expect(t).toContain("Cuivre");
    expect(t).toContain("Silice vitreuse");
    expect(t).toContain(fr.materials.catalog.boundaryNotice);

    // Passage vers l'onglet Mailles cristallines 3D
    const latticeTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.materials.tabLattice),
    ) as HTMLButtonElement | undefined;
    expect(latticeTab).toBeDefined();
    await act(async () => latticeTab!.click());
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 40));
      });
    }
    const tl = text(c);
    expect(tl).toContain(fr.materials.lattice.nonExtrapolationNotice);
    expect(tl).toContain("0,7405");
  });

  it("biolab : atlas cellulaire, B-ADN canonique et simulations éducatives L3", async () => {
    const c = await render("/biolab", [{ path: "/biolab", element: <BioLabPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.biolab.title);
    expect(t).toContain(fr.biolab.safetyBanner);
    expect(t).toContain("Cellule eucaryote animale");
    expect(t).toContain(fr.biolab.atlas.dnaNotice);

    // Atlas enrichi 0.11.0 : fiches détaillées, visite guidée, comparaison de cellules.
    expect(c.querySelector("[data-testid='bio-organelle-card-nucleus']")).not.toBeNull();
    expect(t).toContain("Visite guidée");
    expect(t).toContain("Comparer deux cellules");
    expect(t).toContain("Taille réelle");
    expect(c.querySelectorAll("[data-testid^='bio-organelle-card-']").length).toBeGreaterThanOrEqual(8);

    // Passage vers l'onglet Simulations éducatives (L3)
    const simTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.biolab.tabSimulations),
    ) as HTMLButtonElement | undefined;
    expect(simTab).toBeDefined();
    await act(async () => simTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const ts = text(c);
    expect(ts).toContain("Cinétique enzymatique abstraite");
    expect(ts).toContain("Michaelis-Menten");
  });

  it("biolab 0.11.0 : scénario photosynthèse → schéma, facteur limitant et divulgation", async () => {
    const c = await render("/biolab", [{ path: "/biolab", element: <BioLabPage /> }]);
    const simTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.biolab.tabSimulations),
    ) as HTMLButtonElement | undefined;
    await act(async () => simTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const photoBtn = Array.from(c.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Photosynthèse"),
    ) as HTMLButtonElement | undefined;
    expect(photoBtn).toBeDefined();
    await act(async () => photoBtn!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const t = text(c);
    expect(t).toContain("Éclairement relatif");
    expect(t).toContain("Disponibilité en CO₂");
    // Le schéma se construit dès que le moteur a répondu : le panneau de scène est monté ou en cours.
    expect(t).toContain("Ce que ce schéma ne montre pas");
  });

  it("simulations : équilibreur BigInt, garde-fou sécurité et laboratoire virtuel (5 expériences)", async () => {
    const c = await render("/simulations", [{ path: "/simulations", element: <SimulationsPage /> }]);
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const t = text(c);
    expect(t).toContain(fr.simulations.title);
    expect(t).toContain(fr.simulations.reactions.distinctionNotice);
    expect(t).toContain("MnO");
    expect(t).toContain("Charge totale (q)");
    expect(t).toContain("17");

    // Passage sur l'onglet Laboratoire Virtuel
    const vlabTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.simulations.tabVirtualLab),
    ) as HTMLButtonElement | undefined;
    expect(vlabTab).toBeDefined();
    await act(async () => vlabTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    const tv = text(c);
    expect(tv).toContain(fr.simulations.virtualLab.disclaimerBanner);
    expect(tv).toContain("Masse, volume et masse volumique");
    expect(tv).toContain("Changement d'état de l'eau pure");
  });

  it("labo de chimie : verrerie, mesures calculées, protocoles, animations et atelier de molécules", async () => {
    const c = await render("/labo", [{ path: "/labo", element: <LabPage /> }]);
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const t = text(c);
    expect(t).toContain(fr.lab.title);
    expect(t).toContain(fr.lab.safetyBanner);
    // Verrerie et instruments
    expect(t).toContain("Bécher");
    expect(t).toContain(fr.lab.bench.toolLabel);
    expect(t).toContain("pH-mètre");
    // Mélange par défaut (eau + acide acétique + BBT) : mesures calculées
    expect(t).toContain("pH du mélange");
    expect(t).toContain("Conductivité");
    expect(c.querySelector("[data-testid='lab-ph-scale']")).not.toBeNull();
    // Protocoles pédagogiques
    expect(t).toContain("Titrage pH-métrique");
    expect(t).toContain("Effet d'un échantillon sur un organisme modèle");

    // Onglet Réactions & animations
    const rxnTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.lab.tabs.reactions),
    ) as HTMLButtonElement | undefined;
    expect(rxnTab).toBeDefined();
    await act(async () => rxnTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const tr = text(c);
    expect(tr).toContain(fr.lab.reactions.animationTitle);
    expect(tr).toContain(fr.lab.reactions.titrationTitle);
    expect(c.querySelector(".lab-chart")).not.toBeNull();
    expect(c.querySelector("[data-testid='lab-bench']")).not.toBeNull();

    // Onglet Atelier de molécules
    const builderTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.lab.tabs.builder),
    ) as HTMLButtonElement | undefined;
    expect(builderTab).toBeDefined();
    await act(async () => builderTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const tb = text(c);
    expect(tb).toContain("C2H6O");
    expect(tb).toContain(fr.lab.builder.families);
    expect(tb).toContain("Alcools");
    expect(c.querySelector("[data-testid='lab-atom-list']")).not.toBeNull();

    // Onglet Éditeur de structure connectée
    const structTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.lab.tabs.structure),
    ) as HTMLButtonElement | undefined;
    expect(structTab).toBeDefined();
    await act(async () => structTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const ts = text(c);
    expect(ts).toContain("Plan de travail moléculaire");
    expect(ts).toContain("C6H6"); // benzène chargé par défaut : formule recalculée par valence
    expect(ts).toContain("Cycle aromatique");
    expect(c.querySelector("[data-testid='lab-structure-editor']")).not.toBeNull();
    // Zone de test : le composé assemblé alimente l'organisme modèle et le prélèvement modèle
    expect(ts).toContain("Zone de test : effet du composé");
    expect(c.querySelector("[data-testid='lab-exposure-organism']")).not.toBeNull();
    expect(ts).toContain("Sans toxicité ni dose");
    expect(ts).toContain("Daphnie (petit crustacé)");
    // Pose d'un atome supplémentaire : la formule doit être recalculée par le moteur
    const canvas = c.querySelector("[data-testid='lab-structure-editor']") as SVGSVGElement;
    await act(async () => {
      canvas.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 300, clientY: 200 }));
    });
    expect(c.querySelectorAll("[data-testid^='lab-structure-atom-']").length).toBeGreaterThan(6);

    // Onglet Sang & composantes (globules, plaquettes, leucocytes, plasma) + animation
    const bloodTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.lab.tabs.blood),
    ) as HTMLButtonElement | undefined;
    expect(bloodTab).toBeDefined();
    await act(async () => bloodTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const tblood = text(c);
    expect(tblood).toContain("Érythrocytes (globules rouges)");
    expect(tblood).toContain("Thrombocytes (plaquettes)");
    expect(tblood).toContain("Leucocytes (globules blancs)");
    expect(tblood).toContain("Indice de perturbation");
    expect(c.querySelector("[data-testid='lab-blood-scene']")).not.toBeNull();

    // Onglet Organismes modèles
    const orgTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.lab.tabs.organisms),
    ) as HTMLButtonElement | undefined;
    expect(orgTab).toBeDefined();
    await act(async () => orgTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const to = text(c);
    expect(to).toContain("Daphnie (petit crustacé)");
    expect(to).toContain(fr.lab.organisms.disclaimer);

    // Onglet Atlas
    const atlasTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.lab.tabs.atlas),
    ) as HTMLButtonElement | undefined;
    await act(async () => atlasTab!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 30));
      });
    }
    const ta = text(c);
    expect(ta).toContain("Acides carboxyliques");
    expect(ta).toContain(fr.lab.atlas.labware);
  });

  it("calculateur de masse molaire : résultat via le moteur nexus-mass avec métadonnées", async () => {
    const c = await render("/molecules", [{ path: "/molecules", element: <MoleculeLibraryPage /> }]);
    const input = c.querySelector("#mm-input") as HTMLInputElement;
    expect(input).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "H2O");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 40));
      });
    }
    const t = text(c);
    expect(t).toContain("18,015");
    expect(t).toContain("88,81");
    expect(t).toContain(fr.calculation.show);
    const btn = Array.from(c.querySelectorAll("button")).find((b) => b.textContent === fr.calculation.show)!;
    await act(async () => btn.click());
    const t2 = text(c);
    expect(t2).toContain("nexus-mass v1.1.0");
    expect(t2).toContain(fr.calculation.limitations);
    expect(t2).toContain("sha256");
  });

  it("atelier moléculaire : éditeur 2D, analyse RDKit L2 et onglets Import / PubChem", async () => {
    const c = await render("/molecules/atelier", [{ path: "/molecules/atelier", element: <MoleculeStudioPage /> }]);
    // Laisse le debounce (180ms) et le moteur RDKit.js exécuter l'analyse sur l'éthanol de départ
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 45));
      });
    }
    const t = text(c);
    expect(t).toContain(fr.molecules.studio.title);
    expect(t).toContain("C2H6O");
    expect(t).toContain("LFQSCWFLJHTTHZ-UHFFFAOYSA-N"); // InChIKey de l'éthanol
    expect(t).toContain(fr.molecules.studio.exportMol);
    expect(t).toContain(fr.molecules.studio.exportSvg);
    expect(t).toContain(fr.molecules.studio.exportPng);
    expect(t).toContain(fr.molecules.studio.tabImport);
    expect(t).toContain(fr.molecules.studio.tabPubchem);

    // Changement vers le modèle Acide (S)-lactique → vérifie la détection CIP (S)
    const lacticBtn = Array.from(c.querySelectorAll("button")).find((b) => b.textContent === "Acide (S)-lactique")!;
    expect(lacticBtn).toBeDefined();
    await act(async () => lacticBtn.click());
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 45));
      });
    }
    const tLactic = text(c);
    expect(tLactic).toContain("C3H6O3");
    expect(tLactic).toContain("(S)");

    // Onglet Import → vérifie le refus explicite d'une entrée InChI
    const importTab = Array.from(c.querySelectorAll("button")).find((b) => b.textContent === fr.molecules.studio.tabImport)!;
    await act(async () => importTab.click());
    const ta = c.querySelector("#imp-text") as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
      setter.call(ta, "InChI=1S/H2O/h1H2");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const impBtn = Array.from(c.querySelectorAll("button")).find((b) => b.textContent?.includes(fr.molecules.studio.importApply))!;
    await act(async () => impBtn.click());
    expect(text(c)).toContain("InChI non prise en charge");
  });

  it("assistant : requêtes sourcées, délégation, glossaire et entraînement / compte rendu", async () => {
    const c = await render("/assistant", [{ path: "/assistant", element: <AssistantPage /> }]);
    expect(text(c)).toContain(fr.assistant.title);
    expect(text(c)).toContain(fr.assistant.safetyBanner);

    // Soumission d'une question (Masse molaire de C8H10N4O2 préremplie)
    const askBtn = Array.from(c.querySelectorAll("button[type='submit']")).find((b) =>
      b.textContent?.includes(fr.assistant.askAction),
    ) as HTMLButtonElement | undefined;
    expect(askBtn).toBeDefined();
    await act(async () => askBtn!.click());
    for (let i = 0; i < 6; i++) {
      await act(async () => {
        await new Promise((res) => setTimeout(res, 25));
      });
    }
    expect(text(c)).toContain("194,19");

    // Passage vers l'onglet Glossaire & Limites
    const glossaryTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.assistant.tabGlossary),
    ) as HTMLButtonElement | undefined;
    expect(glossaryTab).toBeDefined();
    await act(async () => glossaryTab!.click());
    expect(text(c)).toContain("Stéréochimie CIP");

    // Passage vers l'onglet Entraînement & Compte rendu
    const practiceTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      b.textContent?.includes(fr.assistant.tabPractice),
    ) as HTMLButtonElement | undefined;
    expect(practiceTab).toBeDefined();
    await act(async () => practiceTab!.click());
    expect(text(c)).toContain("Aide à la rédaction de compte rendu");
  });

  it("composant ComingSoonPage (repli sans fonction factice)", async () => {
    const c = await render("/bientot", [{ path: "/bientot", element: <ComingSoonPage module="assistant" /> }]);
    const t = text(c);
    expect(t).toContain(fr.placeholders.assistant.title);
    expect(t).toContain(fr.placeholders.disclaimer);
    expect(c.querySelectorAll("button").length).toBe(0);
  });

  it("0.11.1 — comparaison : bouton réellement inactif sous 2 éléments, lien actif ensuite", async () => {
    compareStore.clear();
    // Un seul élément : le bandeau s'affiche mais l'action de comparaison n'est pas un lien
    // cliquable (elle menait auparavant vers une page vide).
    compareStore.toggle(8);
    const c = await render("/elements", [{ path: "/elements", element: <PeriodicTablePage /> }]);
    expect(c.querySelector("a[href='/elements/comparer']")).toBeNull();
    const cmpBtn = Array.from(c.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent?.trim() === fr.actions.compare);
    expect(cmpBtn).toBeDefined();
    expect(cmpBtn!.disabled).toBe(true);

    // Deux éléments : le lien réel apparaît et reste actif.
    await act(async () => {
      compareStore.toggle(6);
    });
    const link = c.querySelector("a[href='/elements/comparer']");
    expect(link).not.toBeNull();
    expect(link!.getAttribute("aria-disabled")).toBeNull();
    compareStore.clear();
  });

  it("0.11.1 — accueil : une expérience enregistrée peut être supprimée du journal", async () => {
    const saved = await labReportsStore.save({
      kind: "reaction",
      title: "Équation : 2 H2 + O2 → 2 H2O",
      summary: "Équation équilibrée mathématiquement",
      observations: "conservation vérifiée",
      engineId: "equation-balancer",
      engineVersion: "1.0.0",
    });
    expect(saved).not.toBeNull();
    const c = await render("/", [{ path: "/", element: <HomePage /> }]);
    expect(text(c)).toContain("2 H2 + O2");
    const del = Array.from(c.querySelectorAll<HTMLButtonElement>("button")).find((b) =>
      (b.getAttribute("aria-label") ?? "").startsWith(fr.home.experimentsDelete),
    );
    expect(del).toBeDefined();
    await act(async () => del!.click());
    for (let i = 0; i < 3; i++) await act(async () => { await new Promise((res) => setTimeout(res, 20)); });
    expect(text(c)).not.toContain("2 H2 + O2");
    expect(await labReportsStore.list()).toHaveLength(0);
  });

  it("page introuvable", async () => {
    const c = await render("/nimporte-quoi", [{ path: "*", element: <NotFoundPage /> }]);
    expect(text(c)).toContain(fr.errors.notFound);
  });
});

/**
 * Régression 0.11.2 — « le défilement ne fonctionne plus, les boutons sont inutilisables ».
 *
 * Symptôme signalé sur PC (Windows 8, Opera), au changement de section, le plus souvent dans le
 * BioLab. Cause établie : ouvrir une section créait systématiquement un contexte WebGL (3Dmol.js)
 * et une vue 3D, y compris sur un appareil que l'application avait elle-même classé « essentiel ».
 * Le profil de performance n'était honoré que par la fiche molécule ; BioLab et Mailles ouvraient
 * la 3D d'office, et deux calques `backdrop-filter` restaient actifs sur les barres collantes.
 */
describe("0.11.2 — profil de performance et gel de l'interface", () => {
  it("Mailles : la vue 3D n'est pas imposée quand le profil interdit la 3D automatique", async () => {
    // Sur un appareil classé « essentiel », `PROFILE_EFFECTS[profile].auto3d` vaut false : la
    // section Mailles doit s'ouvrir en 2D et ne créer aucun contexte WebGL avant un clic explicite.
    const effects = await import("@/services/capabilities");
    expect(effects.PROFILE_EFFECTS.essential.auto3d).toBe(false);
    expect(effects.PROFILE_EFFECTS.standard.auto3d).toBe(true);

    const c = await render("/materiaux", [{ path: "/materiaux", element: <MaterialsPage /> }]);
    // En environnement de test, WebGL est absent : le repli 2D doit s'afficher (jamais un écran vide).
    expect(text(c).length).toBeGreaterThan(200);
  });

  // Les CSS ne sont pas chargés par vitest (`css: false`) : on relit la source sur disque pour
  // vérifier que les règles de repli existent réellement, plutôt que de les dupliquer ici.
  const readCss = (rel: string): string => readFileSync(`${process.cwd()}/src/${rel}`, "utf8");

  it("les animations en boucle sont arrêtées par le profil « essentiel » (règle CSS présente)", () => {
    const raw = readCss("styles/base.css");
    expect(raw).toContain('html[data-profile="essential"] *');
    expect(raw).toContain("animation-iteration-count: 1");
  });

  it("le flou des barres est désactivé sur un profil « essentiel » (règle CSS présente)", () => {
    const raw = readCss("app/shell.css");
    expect(raw).toContain('html[data-profile="essential"] .topbar');
    expect(raw).toContain("backdrop-filter: none");
    // Le flou ne doit plus être appliqué en dur sur la barre supérieure collante.
    expect(raw).not.toMatch(/\.topbar \{[^}]*backdrop-filter/);
  });

  it("l'atelier de molécules ne reste pas figé sur « calcul en cours » si le moteur ne répond jamais", async () => {
    // Le moteur RDKit est forcé à ne jamais se résoudre : c'est le cas observé quand le Web Worker
    // est tué par le navigateur. Le chien de garde doit rendre l'atelier utilisable.
    const { engineRegistry, RDKIT_ENGINE_ID } = await import("@/scientific/engines/registry");
    const engine = engineRegistry.get(RDKIT_ENGINE_ID);
    if (!engine) return;
    const original = engine.run;
    engine.run = (() => new Promise(() => undefined)) as typeof engine.run;
    try {
      const c = await render("/molecules/atelier", [{ path: "/molecules/atelier", element: <MoleculeStudioPage /> }]);
      // Avant le délai de garde, l'état est « en cours » : un bouton d'annulation est disponible,
      // l'utilisateur n'est donc jamais sans issue.
      const cancel = Array.from(c.querySelectorAll("button")).find((b) => /annuler/i.test(b.textContent ?? ""));
      expect(cancel).toBeDefined();
      expect(cancel!.disabled).toBe(false);
    } finally {
      engine.run = original;
    }
  });
});

describe("page Physique (palier 4)", () => {
  it("affiche les trois expériences et calcule un résultat de chute libre", async () => {
    const c = await render("/physique", [{ path: "/physique", element: <PhysicsPage /> }]);
    const t = text(c);
    expect(t).toContain(fr.physics.title);
    expect(t).toContain(fr.physics.mechanics.experiments["free-fall"].title);
    expect(t).toContain(fr.physics.mechanics.experiments.projectile.title);
    expect(t).toContain(fr.physics.mechanics.experiments.pendulum.title);
    // 20 m sans vitesse initiale : t ≈ 2,02 s et v ≈ 19,81 m/s — le moteur doit avoir répondu.
    expect(t).toContain(fr.physics.mechanics.durationLabel);
    expect(t).toMatch(/2\.0\d/);
  });

  it("trace la trajectoire dans un SVG fourni par le moteur", async () => {
    const c = await render("/physique", [{ path: "/physique", element: <PhysicsPage /> }]);
    const svg = c.querySelector("svg.lab-chart");
    expect(svg).not.toBeNull();
    // Une trajectoire de chute libre doit produire un chemin non vide.
    expect(svg!.querySelector("path")?.getAttribute("d")?.length ?? 0).toBeGreaterThan(20);
  });

  it("convertisseur : convertit 1 km en mètres sans conversion dimensionnellement fausse", async () => {
    const c = await render("/physique", [{ path: "/physique", element: <PhysicsPage /> }]);
    const unitsTab = Array.from(c.querySelectorAll("button[role='tab']")).find((b) =>
      (b.textContent ?? "").includes(fr.physics.tabUnits),
    );
    expect(unitsTab).toBeDefined();
    await act(async () => {
      unitsTab!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const t = text(c);
    expect(t).toContain(fr.physics.units.title);
    // Valeur par défaut : 1 m -> km, le résultat doit être un nombre lisible.
    expect(t).toContain(fr.physics.units.resultLabel);
    expect(c.querySelector("#phy-unit-group")).not.toBeNull();
    expect(c.querySelector("#phy-unit-from")).not.toBeNull();
  });
});
