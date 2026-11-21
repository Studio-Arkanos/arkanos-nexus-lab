/**
 * Régression 0.11.2 — gel de l'interface au changement de section.
 *
 * Trois défauts distincts ont été établis par lecture du code, et chacun suffisait à rendre
 * l'application inutilisable sur un PC modeste :
 *
 * 1. BioLab (onglet par défaut « Atlas ») et Mailles ouvraient la vue 3D d'office, donc créaient
 *    un contexte WebGL à chaque visite de section, alors que le profil de performance « essentiel »
 *    interdit explicitement cette ouverture automatique (`auto3d: false`). Le profil n'était
 *    honoré que par la fiche molécule.
 * 2. Deux `backdrop-filter: blur(8px)` restaient actifs sur une barre collante et une barre fixe.
 * 3. Les animations en boucle (`infinite`) continuaient de tourner même quand le réglage
 *    « réduire les animations » était actif, car `animation-duration: 0.01ms` ne les arrête pas.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROFILE_EFFECTS, recommendProfile, type Capabilities } from "@/services/capabilities";

const read = (rel: string) => readFileSync(`${process.cwd()}/src/${rel}`, "utf8");

const LOW_END: Capabilities = {
  webgl: true,
  webgl2: false,
  wasm: true,
  indexedDb: true,
  serviceWorker: true,
  webCrypto: true,
  workers: true,
  deviceMemoryGb: 2,
  hardwareConcurrency: 2,
  saveData: false,
  prefersReducedMotion: false,
  touch: false,
  viewportWidth: 1366,
};

describe("0.11.2 — profil de performance honorable", () => {
  it("un appareil modeste est classé « essentiel » et interdit la 3D automatique", () => {
    const rec = recommendProfile(LOW_END);
    expect(rec.profile).toBe("essential");
    expect(PROFILE_EFFECTS.essential.auto3d).toBe(false);
    expect(PROFILE_EFFECTS.essential.antialias3d).toBe(false);
    expect(PROFILE_EFFECTS.essential.effects3d).toBe(false);
  });

  it("BioLab : la vue B-ADN ne s'ouvre pas en 3D quand le profil l'interdit", () => {
    const src = read("features/biolab/BioAtlasTab.tsx");
    expect(src).toContain("PROFILE_EFFECTS[profile].auto3d");
    // plus d'ouverture en 3D codée en dur
    expect(src).not.toContain('useState<"3d" | "2d">("3d")');
  });

  it("Mailles cristallines : la vue 3D ne s'ouvre pas d'office quand le profil l'interdit", () => {
    const src = read("features/materials/CrystalLatticeTab.tsx");
    expect(src).toContain("PROFILE_EFFECTS[profile].auto3d");
    expect(src).not.toContain('useState<"3d" | "2d">("3d")');
  });

  it("les barres collantes n'appliquent plus de flou en dur", () => {
    const css = read("app/shell.css");
    const topbar = css.match(/\.topbar \{([\s\S]*?)\}/);
    expect(topbar).not.toBeNull();
    expect(topbar![1]).not.toContain("backdrop-filter");
    const bottombar = css.match(/\.bottombar \{([\s\S]*?)\}/);
    expect(bottombar).not.toBeNull();
    expect(bottombar![1]).not.toContain("backdrop-filter");
  });

  it("les animations en boucle sont réellement arrêtées (pas seulement accélérées)", () => {
    const css = read("styles/base.css");
    expect(css).toContain("animation-iteration-count: 1");
    expect(css).toContain('html[data-profile="essential"] *');
  });
});
