/**
 * Adaptateur 3Dmol.js pour le visualiseur de molécules.
 *
 * Toute la connaissance de l'API 3Dmol est confinée ici : le composant React ne manipule
 * qu'un `MoleculeEngine` typé. Choix notables (ADR 0007) :
 * - une seule instance de visualiseur (et donc un seul contexte WebGL) par montage, réutilisée
 *   quand la structure change ; `dispose()` libère explicitement le contexte WebGL
 *   (`WEBGL_lose_context`) pour éviter l'épuisement des contextes au fil de la navigation ;
 * - chargement différé de la bibliothèque (~540 Ko) avec nouvelles tentatives ;
 * - cadrage corrigé pour les petites molécules (3Dmol impose une distance minimale de 5 Å
 *   qui rend l'eau ou H₂ minuscules) ;
 * - couleurs d'éléments partagées avec la vue 2D ; fond transparent (dégradé géré en CSS).
 */
import type { AtomSpec, GLViewer } from "3dmol";
import { elementColorMap } from "@/scientific/elementColors";
import { extentOf, framing, type Vec3 } from "@/scientific/geometry3d";
import { parseSdf } from "@/scientific/sdf";

export type MolStyle = "stick" | "sphere" | "line";
export type Projection = "perspective" | "orthographic";

export interface EngineAtom extends Vec3 {
  /** Indice 1-based, identique à celui du fichier SDF. */
  index: number;
  symbol: string;
}

export interface EngineOptions {
  antialias: boolean;
  /** Occlusion ambiante + contour (coûteux sur matériel modeste : désactivé en profil Essentiel). */
  effects: boolean;
  onHover?: (atom: EngineAtom | null) => void;
  onClick?: (atom: EngineAtom) => void;
  onContextLost?: () => void;
}

export interface StructureOptions {
  /** Rayons (Å) imposés par élément pour le style « espace rempli » (ex. rayons ioniques d'un cristal). */
  fixedRadii?: Record<string, number>;
  /**
   * Orientation initiale (degrés, autour des axes x puis y de l'écran). Une maille cubique vue pile
   * selon un axe paraît plate : une légère inclinaison restitue la profondeur.
   */
  initialTilt?: { x: number; y: number };
  /** Style et étiquettes initiaux (appliqués en un seul rendu). */
  style?: MolStyle;
  labels?: boolean;
}

export interface MeasurementOverlay {
  /** Points reliés par des segments pointillés (2 : distance, 3 : angle au 2e point). */
  points: Vec3[];
  label: string;
}

export interface MoleculeEngine {
  setStructure(sdf: string, options?: StructureOptions): { atomCount: number };
  setStyle(style: MolStyle): void;
  setLabels(on: boolean): void;
  /** Atomes mis en évidence (indices 1-based, dans l'ordre de sélection). */
  setSelection(indices: number[]): void;
  setMeasurement(overlay: MeasurementOverlay | null): void;
  setSpin(on: boolean): void;
  setProjection(projection: Projection): void;
  resetView(animate: boolean): void;
  rotate(degrees: number, axis: "x" | "y" | "z"): void;
  zoom(factor: number): void;
  translate(dxPx: number, dyPx: number): void;
  resize(): void;
  /** Image PNG du rendu (fond transparent). */
  pngDataUrl(): string;
  dispose(): void;
}

export type EngineFailure = { kind: "webgl"; detail: string } | { kind: "load"; detail: string } | { kind: "runtime"; detail: string };

type ThreeDMol = typeof import("3dmol");

const LOAD_ATTEMPTS = 3;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let libraryPromise: Promise<ThreeDMol> | null = null;

/**
 * Charge 3Dmol.js à la demande. En cas d'échec réseau (chunk indisponible, mise à jour de
 * l'application en cours), jusqu'à trois tentatives espacées ; l'échec final est signalé
 * comme `load` pour que l'interface propose un rechargement plutôt qu'un repli silencieux.
 */
export function load3Dmol(): Promise<ThreeDMol> {
  if (!libraryPromise) {
    libraryPromise = (async () => {
      let lastError: unknown = null;
      for (let attempt = 0; attempt < LOAD_ATTEMPTS; attempt++) {
        try {
          const mod = (await import("3dmol")) as ThreeDMol & { default?: ThreeDMol };
          return mod.default ?? mod;
        } catch (e) {
          lastError = e;
          await sleep(300 * 2 ** attempt);
        }
      }
      libraryPromise = null;
      throw lastError instanceof Error ? lastError : new Error(String(lastError));
    })();
  }
  return libraryPromise;
}

/** Sonde WebGL légère (contexte libéré aussitôt). Négatif ⇒ inutile de charger la bibliothèque. */
export function probeWebGL(): { ok: boolean; detail: string } {
  if (typeof document === "undefined") return { ok: false, detail: "document indisponible" };
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | WebGL2RenderingContext | null;
    if (!gl) return { ok: false, detail: "getContext('webgl') a renvoyé null" };
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { ok: true, detail: "" };
  } catch (e) {
    return { ok: false, detail: e instanceof Error ? e.message : String(e) };
  }
}

export function classifyError(e: unknown): EngineFailure {
  const detail = e instanceof Error ? e.message : String(e);
  if (/webgl/i.test(detail)) return { kind: "webgl", detail };
  if (/import|fetch|load|module|chunk|network/i.test(detail)) return { kind: "load", detail };
  return { kind: "runtime", detail };
}

const SELECTION_COLOR = "#35e0ff";
const LABEL_FONT = "Rajdhani, 'Segoe UI', system-ui, sans-serif";

type ViewArray = number[];
type Quat = [number, number, number, number];

/** Interpolation sphérique de deux quaternions (x, y, z, w) — pour animer un retour de vue. */
function slerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb: Quat = cos < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b;
  cos = Math.abs(cos);
  if (cos > 0.9995) {
    const out: Quat = [a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t];
    const n = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
    return [out[0] / n, out[1] / n, out[2] / n, out[3] / n];
  }
  const theta = Math.acos(cos);
  const sin = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sin;
  const wb = Math.sin(t * theta) / sin;
  return [a[0] * wa + bb[0] * wb, a[1] * wa + bb[1] * wb, a[2] * wa + bb[2] * wb, a[3] * wa + bb[3] * wb];
}

/** Lit une vue 3Dmol (8 nombres) de façon sûre ; `null` si la forme est inattendue. */
function readView(viewer: GLViewer): { pos: Quat; quat: Quat } | null {
  const v = viewer.getView() as unknown;
  if (!Array.isArray(v) || v.length < 8 || v.slice(0, 8).some((x) => typeof x !== "number")) return null;
  const n = v as number[];
  return { pos: [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 0], quat: [n[4] ?? 0, n[5] ?? 0, n[6] ?? 0, n[7] ?? 1] };
}

const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

export async function createEngine(host: HTMLElement, options: EngineOptions): Promise<MoleculeEngine> {
  const $3Dmol = await load3Dmol();
  const viewer: GLViewer = $3Dmol.createViewer(host, {
    backgroundColor: "#0a101f",
    backgroundAlpha: 0,
    antialias: options.antialias,
    disableFog: true,
    hoverDuration: 60,
  });
  if (options.effects) {
    viewer.setViewStyle({ style: "outline ambientOcclusion", color: "#04060d", width: 0.06, strength: 0.75, radius: 4 } as never);
  }

  const canvas = viewer.getCanvas();
  const onLost = () => options.onContextLost?.();
  canvas.addEventListener("webglcontextlost", onLost);

  // 3Dmol.js installe un ResizeObserver et un IntersectionObserver qui redessinent chacun la scène dès
  // la création (deux rendus inutiles, coûteux avec les effets). On les remplace par un seul observateur
  // qui ne redessine que si la taille de l'hôte a réellement changé.
  const internals = viewer as unknown as { divwatcher?: ResizeObserver; intwatcher?: IntersectionObserver };
  internals.divwatcher?.disconnect();
  internals.intwatcher?.disconnect();
  let lastSize = { w: host.clientWidth, h: host.clientHeight };
  const resizeIfNeeded = () => {
    if (disposed) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (w === lastSize.w && h === lastSize.h) return;
    lastSize = { w, h };
    if (w > 0 && h > 0) viewer.resize();
  };
  const sizeWatcher = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resizeIfNeeded()) : null;
  sizeWatcher?.observe(host);

  let style: MolStyle = "stick";
  let labels = false;
  let selection: number[] = [];
  let scheme: { prop: string; map: Record<string, number> } = { prop: "elem", map: {} };
  let fixedRadii: Record<string, number> = {};
  let symbols: string[] = [];
  let extent: ReturnType<typeof extentOf> = null;
  let zoomFactor = 1;
  let homeView: { pos: Quat; quat: Quat } | null = null;
  /** Vue après cadrage 3Dmol + inclinaison, avant le facteur de zoom (sert à recalculer la vue maison par style). */
  let homeBase: { pos: Quat; quat: Quat } | null = null;
  const CAMERA_Z = (viewer as unknown as { CAMERA_Z?: number }).CAMERA_Z ?? 150;
  /** Reproduit `GLViewer.zoom(factor, 0)` sans rendu (pas de limites de zoom configurées). */
  const zoomedZ = (z: number, factor: number): number => Math.min(CAMERA_Z - 1, CAMERA_Z - (CAMERA_Z - z) / factor);
  const homeFromBase = (): { pos: Quat; quat: Quat } | null =>
    homeBase ? { pos: [homeBase.pos[0], homeBase.pos[1], homeBase.pos[2], zoomedZ(homeBase.pos[3], zoomFactor)], quat: homeBase.quat } : null;
  let viewAnimation = 0;
  let initialTilt: { x: number; y: number } | undefined;
  let spinning = false;
  let currentProjection: Projection = "perspective";
  let disposed = false;

  const toEngineAtom = (a: AtomSpec): EngineAtom => ({
    index: (a.serial ?? a.index ?? 0) + 1,
    symbol: a.elem ?? "?",
    x: a.x ?? 0,
    y: a.y ?? 0,
    z: a.z ?? 0,
  });

  /** Échelle des sphères par style (fraction du rayon de van der Waals de 3Dmol.js). */
  const SPHERE_SCALE: Record<MolStyle, number> = { sphere: 1, stick: 0.27, line: 0.11 };
  const vdw = $3Dmol.GLModel.vdwRadii as Record<string, number | undefined>;
  /** Plus grand rayon de sphère rendu dans le style courant (Å). */
  const maxAtomRadius = (): number => {
    let r = 0;
    for (const sym of symbols) {
      const base = style === "sphere" && fixedRadii[sym] !== undefined ? fixedRadii[sym] : (vdw[sym] ?? 1.5) * SPHERE_SCALE[style];
      r = Math.max(r, base);
    }
    return style === "line" ? Math.max(r, 0.07) : r;
  };
  const computeZoomFactor = () => framing(extent, maxAtomRadius()).zoomFactor;

  const applyStyle = () => {
    if (disposed) return;
    // Style de base par mode. Les atomes sélectionnés reçoivent un style complet (et non un `addStyle`
    // fusionné) : dans 3Dmol.js, `colorscheme` l'emporte sur `color`, la surbrillance resterait donc invisible.
    const stickPart = style === "line" ? { radius: 0.07, colorscheme: scheme, showNonBonded: true } : { radius: 0.15, colorscheme: scheme, showNonBonded: true };
    const base = style === "sphere" ? { sphere: { scale: 1, colorscheme: scheme } } : { stick: stickPart, sphere: { scale: SPHERE_SCALE[style], colorscheme: scheme } };
    viewer.setStyle({}, base);
    if (style === "sphere") {
      for (const [elem, radius] of Object.entries(fixedRadii)) viewer.setStyle({ elem }, { sphere: { radius, colorscheme: scheme } });
    }
    if (selection.length > 0) {
      const model = viewer.getModel();
      for (const atomIndex of selection) {
        const atom = model?.selectedAtoms({ index: atomIndex - 1 })[0];
        const fixed = style === "sphere" && atom?.elem ? fixedRadii[atom.elem] : undefined;
        const highlight = fixed !== undefined ? { radius: fixed * 1.02, color: SELECTION_COLOR } : { scale: SPHERE_SCALE[style] * 1.12, color: SELECTION_COLOR };
        viewer.setStyle({ index: atomIndex - 1 }, style === "sphere" ? { sphere: highlight } : { stick: stickPart, sphere: highlight });
      }
    }
    viewer.removeAllLabels();
    if (labels) {
      viewer.addPropertyLabels(
        "elem",
        {},
        { font: LABEL_FONT, fontSize: 14, fontColor: "#eef6ff", backgroundColor: "#04060d", backgroundOpacity: 0.55, borderThickness: 0, inFront: true, alignment: "center" } as never,
      );
    }
    selection.forEach((atomIndex, k) => {
      const atom = viewer.getModel()?.selectedAtoms({ index: atomIndex - 1 })[0];
      if (!atom) return;
      viewer.addLabel(String(k + 1), {
        position: { x: atom.x ?? 0, y: atom.y ?? 0, z: atom.z ?? 0 },
        font: LABEL_FONT,
        fontSize: 13,
        fontColor: "#04121a",
        backgroundColor: SELECTION_COLOR,
        backgroundOpacity: 0.95,
        borderThickness: 0,
        inFront: true,
        alignment: "center",
      } as never);
    });
    drawMeasurement();
    viewer.render();
  };

  let measurement: MeasurementOverlay | null = null;
  const drawMeasurement = () => {
    viewer.removeAllShapes();
    if (!measurement || measurement.points.length < 2) return;
    const pts = measurement.points;
    for (let i = 0; i < pts.length - 1; i++) {
      viewer.addCylinder({ start: pts[i], end: pts[i + 1], radius: 0.04, dashed: true, dashLength: 0.22, gapLength: 0.14, color: SELECTION_COLOR, fromCap: 2, toCap: 2 } as never);
    }
    const anchor = pts.length === 3 ? pts[1]! : { x: (pts[0]!.x + pts[1]!.x) / 2, y: (pts[0]!.y + pts[1]!.y) / 2, z: (pts[0]!.z + pts[1]!.z) / 2 };
    viewer.addLabel(measurement.label, {
      position: anchor,
      font: LABEL_FONT,
      fontSize: 15,
      fontColor: "#ffffff",
      backgroundColor: "#0e7ea3",
      backgroundOpacity: 0.92,
      borderThickness: 0,
      inFront: true,
      alignment: "center",
      screenOffset: { x: 0, y: -22 },
    } as never);
  };

  const hoverable = Boolean(options.onHover);
  const clickable = Boolean(options.onClick);

  /**
   * Calcule et applique la vue « maison » : rotation identité, cadrage 3Dmol sur la structure,
   * inclinaison initiale, puis facteur de zoom (rayons rendus + aération).
   */
  const computeHome = () => {
    if (disposed) return;
    const current = readView(viewer);
    if (current) viewer.setView([...current.pos, 0, 0, 0, 1] as ViewArray);
    viewer.zoomTo({}, 0);
    if (initialTilt?.x) viewer.rotate(initialTilt.x, "x", 0);
    if (initialTilt?.y) viewer.rotate(initialTilt.y, "y", 0);
    homeBase = readView(viewer);
    homeView = homeFromBase();
    if (homeView) viewer.setView([...homeView.pos, ...homeView.quat] as ViewArray);
  };

  const engine: MoleculeEngine = {
    setStructure(sdf, structureOptions) {
      if (disposed) return { atomCount: 0 };
      viewer.removeAllModels();
      viewer.removeAllLabels();
      viewer.removeAllShapes();
      selection = [];
      measurement = null;
      fixedRadii = structureOptions?.fixedRadii ?? {};
      initialTilt = structureOptions?.initialTilt;
      homeView = null;
      const parsed = parseSdf(sdf);
      symbols = parsed.ok ? Object.keys(parsed.value.elementCounts) : [];
      extent = parsed.ok ? extentOf(parsed.value.atoms) : null;
      scheme = { prop: "elem", map: elementColorMap(symbols) };
      if (structureOptions?.style) style = structureOptions.style;
      if (structureOptions?.labels !== undefined) labels = structureOptions.labels;
      zoomFactor = computeZoomFactor();
      const model = viewer.addModel(sdf, "sdf", { keepH: true });
      if (hoverable) {
        viewer.setHoverable(
          {},
          true,
          (atom: AtomSpec) => options.onHover?.(toEngineAtom(atom)),
          () => options.onHover?.(null),
        );
      }
      if (clickable) viewer.setClickable({}, true, (atom: AtomSpec) => options.onClick?.(toEngineAtom(atom)));
      // Vue « maison » calculée AVANT d'appliquer un style : les rendus intermédiaires de 3Dmol.js
      // (setView, zoomTo, rotate) ne dessinent alors aucune géométrie et restent quasi gratuits.
      homeBase = null;
      homeView = null;
      computeHome();
      applyStyle();
      return { atomCount: model.selectedAtoms({}).length };
    },
    setStyle(next) {
      if (next === style) return;
      style = next;
      const previous = zoomFactor;
      zoomFactor = computeZoomFactor();
      homeView = homeFromBase();
      applyStyle();
      // Le cadrage dépend des rayons rendus : ajustement du zoom en douceur, sans toucher à l'orientation.
      if (!disposed && zoomFactor !== previous) viewer.zoom(zoomFactor / previous, 160);
    },
    setLabels(on) {
      if (on === labels) return;
      labels = on;
      applyStyle();
    },
    setSelection(indices) {
      if (indices.length === selection.length && indices.every((v, i) => v === selection[i])) return;
      selection = [...indices];
      applyStyle();
    },
    setMeasurement(overlay) {
      if (overlay === measurement || (overlay === null && measurement === null)) return;
      measurement = overlay;
      drawMeasurement();
      viewer.render();
    },
    setSpin(on) {
      if (disposed || on === spinning) return;
      spinning = on;
      if (on) viewer.spin("y", 0.45, true);
      else viewer.spin(false);
    },
    setProjection(projection) {
      if (disposed || projection === currentProjection) return;
      currentProjection = projection;
      viewer.setProjection(projection);
      viewer.render();
    },
    resetView(animate) {
      if (disposed) return;
      cancelAnimationFrame(viewAnimation);
      if (!homeView) {
        computeHome();
        return;
      }
      const target = homeView;
      const from = readView(viewer);
      if (!animate || !from) {
        viewer.setView([...target.pos, ...target.quat] as ViewArray);
        return;
      }
      const start = performance.now();
      const duration = 320;
      const step = (now: number) => {
        if (disposed) return;
        const t = Math.min(1, (now - start) / duration);
        const e = easeOutCubic(t);
        const pos = from.pos.map((v, i) => v + ((target.pos[i] ?? v) - v) * e);
        viewer.setView([...pos, ...slerp(from.quat, target.quat, e)] as ViewArray);
        if (t < 1) viewAnimation = requestAnimationFrame(step);
      };
      viewAnimation = requestAnimationFrame(step);
    },
    rotate(degrees, axis) {
      if (disposed) return;
      viewer.rotate(degrees, axis, 120);
    },
    zoom(factor) {
      if (disposed) return;
      viewer.zoom(factor, 120);
    },
    translate(dx, dy) {
      if (disposed) return;
      viewer.translate(dx, dy, 120);
    },
    resize() {
      resizeIfNeeded();
    },
    pngDataUrl() {
      return viewer.pngURI();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(viewAnimation);
      try {
        viewer.spin(false);
        viewer.removeAllLabels();
        viewer.removeAllShapes();
        viewer.removeAllModels();
      } catch {
        /* le visualiseur peut déjà être dans un état invalide (contexte perdu) */
      }
      canvas.removeEventListener("webglcontextlost", onLost);
      sizeWatcher?.disconnect();
      try {
        const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        /* ignore */
      }
      canvas.remove();
    },
  };
  return engine;
}
