/**
 * Détection des capacités de l'appareil et profils de performance
 * (cahier des charges §12.2 et §12.4).
 *
 * Le profil est recommandé à partir des capacités détectées et reste
 * modifiable manuellement dans les Paramètres. Aucune mesure n'est inventée :
 * une information non exposée par le navigateur est `null`.
 */
import type { PerformanceProfile } from "@nexus-lab/simulation-contracts";
import { detectWebGL } from "./network";

export type { PerformanceProfile };

export interface Capabilities {
  webgl: boolean;
  webgl2: boolean;
  wasm: boolean;
  indexedDb: boolean;
  serviceWorker: boolean;
  webCrypto: boolean;
  workers: boolean;
  /** Go, arrondi par le navigateur (Chrome/Edge uniquement) ; `null` si non exposé. */
  deviceMemoryGb: number | null;
  hardwareConcurrency: number | null;
  saveData: boolean;
  prefersReducedMotion: boolean;
  touch: boolean;
  viewportWidth: number | null;
}

function detectWebGL2(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return false;
    (gl as WebGL2RenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function detectWasm(): boolean {
  try {
    if (typeof WebAssembly !== "object" || typeof WebAssembly.instantiate !== "function") return false;
    // Module minimal valide (en-tête + version) : vérifie que la compilation est permise (CSP).
    const mod = new WebAssembly.Module(Uint8Array.of(0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00));
    return mod instanceof WebAssembly.Module;
  } catch {
    return false;
  }
}

export function detectCapabilities(): Capabilities {
  const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }) : undefined;
  const hasDoc = typeof document !== "undefined";
  const hasWin = typeof window !== "undefined";
  return {
    webgl: hasDoc ? detectWebGL() : false,
    webgl2: hasDoc ? detectWebGL2() : false,
    wasm: detectWasm(),
    indexedDb: typeof indexedDB !== "undefined",
    serviceWorker: Boolean(nav && "serviceWorker" in nav),
    webCrypto: Boolean((globalThis.crypto as Crypto | undefined)?.subtle),
    workers: typeof Worker !== "undefined",
    deviceMemoryGb: typeof nav?.deviceMemory === "number" ? nav.deviceMemory : null,
    hardwareConcurrency: typeof nav?.hardwareConcurrency === "number" ? nav.hardwareConcurrency : null,
    saveData: Boolean(nav?.connection?.saveData),
    prefersReducedMotion: hasWin && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false,
    touch: hasWin && ("ontouchstart" in window || (nav?.maxTouchPoints ?? 0) > 0),
    viewportWidth: hasWin ? window.innerWidth : null,
  };
}

export interface ProfileRecommendation {
  profile: PerformanceProfile;
  /** Clés de raisons (traduites côté interface). */
  reasons: Array<"noWebgl" | "lowMemory" | "fewCores" | "saveData" | "noWasm" | "highEnd" | "default">;
}

/**
 * Règle de recommandation (déterministe, documentée dans SCIENTIFIC_MODELS.md §9) :
 * - Essential si WebGL absent, mémoire ≤ 2 Go, ≤ 2 cœurs, économiseur de données actif ou WebAssembly absent ;
 * - Advanced si WebGL2 présent, mémoire ≥ 8 Go et ≥ 8 cœurs (informations exposées) ;
 * - Standard sinon.
 * Les informations non exposées par le navigateur ne pénalisent pas l'appareil.
 */
export function recommendProfile(c: Capabilities): ProfileRecommendation {
  const reasons: ProfileRecommendation["reasons"] = [];
  if (!c.webgl) reasons.push("noWebgl");
  if (c.deviceMemoryGb !== null && c.deviceMemoryGb <= 2) reasons.push("lowMemory");
  if (c.hardwareConcurrency !== null && c.hardwareConcurrency <= 2) reasons.push("fewCores");
  if (c.saveData) reasons.push("saveData");
  if (!c.wasm) reasons.push("noWasm");
  if (reasons.length > 0) return { profile: "essential", reasons };
  if (c.webgl2 && c.deviceMemoryGb !== null && c.deviceMemoryGb >= 8 && c.hardwareConcurrency !== null && c.hardwareConcurrency >= 8) {
    return { profile: "advanced", reasons: ["highEnd"] };
  }
  return { profile: "standard", reasons: ["default"] };
}

/**
 * Effets concrets d'un profil dans cette version (tout autre effet serait fictif) :
 * - `auto3d` : la fiche molécule s'ouvre directement en 3D ;
 * - `antialias3d` : anticrénelage du rendu 3Dmol.js ;
 * - `effects3d` : occlusion ambiante et contours (post-traitements 3Dmol.js, coûteux sur matériel modeste).
 */
export const PROFILE_EFFECTS: Record<PerformanceProfile, { auto3d: boolean; antialias3d: boolean; effects3d: boolean }> = {
  essential: { auto3d: false, antialias3d: false, effects3d: false },
  standard: { auto3d: true, antialias3d: true, effects3d: true },
  advanced: { auto3d: true, antialias3d: true, effects3d: true },
};
