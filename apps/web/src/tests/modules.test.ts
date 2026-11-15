import { describe, expect, it } from "vitest";
import type { EngineManifest } from "@nexus-lab/simulation-contracts";
import { MODULES, resolveModules, resolveModuleStatus } from "@/app/modules";
import { engineRegistry } from "@/scientific/engines/registry";
import { recommendProfile, type Capabilities } from "@/services/capabilities";
import { DEFAULT_PREFERENCES, normalizePreferences } from "@/storage/settings";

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

describe("registre des modules (cahier des charges §3.3)", () => {
  it("chaque module a un identifiant unique, une route et des limites explicites quand il est prévu", () => {
    const ids = MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of MODULES) {
      expect(m.route.startsWith("/")).toBe(true);
      if (m.status === "planned") expect(m.limits.some((l) => /Non disponible/i.test(l))).toBe(true);
    }
  });

  it("les modules déclarés disponibles le sont réellement avec les moteurs du registre", async () => {
    const engines = await engineRegistry.manifests();
    const resolved = resolveModules(engines, fullCaps);
    const declaredAvailable = MODULES.filter((m) => m.status === "available").map((m) => m.id);
    const effectivelyAvailable = resolved.filter((r) => r.status === "available").map((r) => r.manifest.id);
    expect(effectivelyAvailable.sort()).toEqual(declaredAvailable.sort());
  });

  it("un module est dégradé en « disabled » si un moteur requis n'est pas opérationnel", () => {
    const molecules = MODULES.find((m) => m.id === "molecules")!;
    const enginesDown: EngineManifest[] = [{ id: "nexus-mass", version: "1.0.0", name: "x", modelLevel: "L1", capabilities: [], available: false }];
    const r = resolveModuleStatus(molecules, enginesDown, fullCaps);
    expect(r.status).toBe("disabled");
    expect(r.missingEngines).toEqual(expect.arrayContaining(["nexus-mass", "nexus-structure-check"]));
  });

  it("un module est dégradé si une capacité de plateforme obligatoire manque", async () => {
    const engines = await engineRegistry.manifests();
    const projects = MODULES.find((m) => m.id === "projects")!;
    const r = resolveModuleStatus(projects, engines, { ...fullCaps, indexedDb: false });
    expect(r.status).toBe("disabled");
    expect(r.missingPlatform).toEqual(["indexedDb"]);
  });

  it("un module prévu n'est jamais promu « disponible », même si tout est présent", async () => {
    const engines = await engineRegistry.manifests();
    const resolved = resolveModules(engines, fullCaps);
    for (const r of resolved) {
      if (r.manifest.status === "planned") expect(r.status).toBe("planned");
    }
  });
});

describe("profils de performance (cahier des charges §12.2)", () => {
  it("recommande Essentiel sans WebGL ou avec peu de mémoire/cœurs", () => {
    expect(recommendProfile({ ...fullCaps, webgl: false }).profile).toBe("essential");
    expect(recommendProfile({ ...fullCaps, deviceMemoryGb: 2 }).profile).toBe("essential");
    expect(recommendProfile({ ...fullCaps, hardwareConcurrency: 2 }).profile).toBe("essential");
    expect(recommendProfile({ ...fullCaps, saveData: true }).reasons).toContain("saveData");
  });

  it("recommande Avancé seulement avec WebGL2, ≥ 8 Go et ≥ 8 cœurs annoncés", () => {
    expect(recommendProfile(fullCaps).profile).toBe("advanced");
    expect(recommendProfile({ ...fullCaps, webgl2: false }).profile).toBe("standard");
  });

  it("ne pénalise pas un appareil dont le navigateur n'expose pas la mémoire ou les cœurs", () => {
    const r = recommendProfile({ ...fullCaps, deviceMemoryGb: null, hardwareConcurrency: null });
    expect(r.profile).toBe("standard");
    expect(r.reasons).toEqual(["default"]);
  });
});

describe("préférences stockées (migration douce)", () => {
  it("complète une préférence 0.1.0 (sans profil ni vue auto) avec les valeurs par défaut", () => {
    const p = normalizePreferences({ welcomeName: "Ada", reduceMotion: true, fontScale: "large", elementsView: "list", moleculeStyle: "sphere", locale: "fr" });
    expect(p.performanceProfile).toBe("auto");
    expect(p.elementsView).toBe("list");
    expect(p.fontScale).toBe("large");
    expect(p.welcomeName).toBe("Ada");
  });

  it("rejette les valeurs inconnues ou corrompues sans planter", () => {
    const p = normalizePreferences({ fontScale: "huge", elementsView: 42, performanceProfile: "turbo", welcomeName: 7 });
    expect(p).toEqual(DEFAULT_PREFERENCES);
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(normalizePreferences("x")).toEqual(DEFAULT_PREFERENCES);
  });
});
