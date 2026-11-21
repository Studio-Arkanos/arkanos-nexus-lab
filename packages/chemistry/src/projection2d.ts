/**
 * Projection 2D déterministe d'une structure 3D — `projection-2d-v1` (niveau L1).
 *
 * Pourquoi ce module existe
 * -------------------------
 * Certaines structures n'existent **que** sous forme 3D dans NEXUS LAB : la maille cristalline
 * produite par `crystal-lattice-solver`, et la double hélice B-ADN canonique. Leur vue 2D se
 * contentait de projeter les coordonnées 3D telles quelles (x, y), ce qui produit deux défauts
 * visibles :
 *
 * 1. **Écrasement.** Une maille cristalline est un empilement : projetée telle quelle, ses atomes
 *    se superposent et les liaisons se croisent sans qu'on puisse lire la géométrie.
 * 2. **Doublons.** Deux atomes distincts peuvent tomber exactement au même endroit à l'écran, ce qui
 *    donne l'illusion d'une seule entité chimique.
 *
 * Ce module ne *calcule* aucune géométrie : il **choisit un point de vue** parmi six axes
 * cartésiens, puis applique une rotation rigide et une projection orthographique. Aucune distance,
 * aucun angle, aucune coordonnée n'est inventé — c'est une transformation isométrique, réversible,
 * de coordonnées qui viennent de la source.
 *
 * Déterminisme
 * ------------
 * Aucun aléatoire, aucune horloge, aucun tri dépendant de l'ordre d'insertion d'un `Map` au-delà de
 * l'ordre des atomes fourni. La même entrée produit toujours la même sortie, ce que les tests
 * vérifient explicitement.
 *
 * Limites assumées
 * ----------------
 * - Une projection orthographique ne montre **jamais** les trois dimensions à la fois : par
 *   construction, les atomes situés derrière sont dessinés au même endroit que ceux de devant.
 *   L'interface doit donc pouvoir signaler les **recouvrements** (c'est ce que fait `collisions`).
 * - Le choix automatique du point de vue maximise l'étalement apparent ; il ne garantit pas
 *   l'absence de croisement de liaisons (problème NP-difficile en général, hors de portée d'un
 *   modèle L1).
 * - L'ordre de dessin (profondeur) est un tri par `depth` décroissant : c'est un ordre d'affichage,
 *   pas une occultation calculée.
 */

/**
 * Points de vue disponibles.
 *
 * Les six premiers sont des axes cartésiens : la projection est exactement orthographique.
 * `iso` applique en plus une **rotation rigide fixe** (lacet 32°, tangage 24°) avant la projection,
 * selon la convention des dessins cristallographiques obliques. Ce n'est toujours pas une
 * déformation : c'est une rotation, donc aucune distance n'est inventée. Cette vue est
 * indispensable aux **empilements périodiques** (mailles cristallines, hélice d'ADN) : vus selon un
 * axe, leurs atomes se superposent exactement, et le dessin ne montre plus rien.
 */
export type ProjectionView = "xy" | "xz" | "yz" | "-xy" | "-xz" | "-yz" | "iso" | "auto";

export const PROJECTION_VIEWS: readonly ProjectionView[] = ["auto", "xy", "xz", "yz", "-xy", "-xz", "-yz", "iso"];

/** Angles de la vue oblique `iso`, en degrés (valeurs fixes : déterminisme garanti). */
export const ISO_YAW_DEG = 32;
export const ISO_PITCH_DEG = 24;

export const PROJECTION_MODEL_VERSION = "projection-2d-v1";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectPoint {
  /** Coordonnée horizontale après projection. */
  x: number;
  /** Coordonnée verticale après projection, **déjà inversée** pour un repère écran. */
  y: number;
  /** Profondeur : valeur croissante = plus proche de l'observateur (sert à l'ordre de dessin). */
  depth: number;
  /** Indice (base 1) de l'atome source, conservé pour rattacher l'étiquette. */
  sourceIndex: number;
}

export interface ProjectionResult {
  /** Point de vue effectivement appliqué (`auto` est résolu en l'un des six). */
  view: Exclude<ProjectionView, "auto">;
  /** Atomes projetés, dans l'ordre de la source. */
  points: ProjectPoint[];
  /** Ordre de dessin recommandé : du plus lointain au plus proche. */
  drawOrder: number[];
  /** Étendue de la structure le long de l'axe de visée (0 pour une structure réellement plane). */
  depthSpan: number;
  /** Profondeur non nulle : la structure n'est pas plane, la projection perd donc de l'information. */
  isVolumetric: boolean;
}

function isoRotate(v: Vec3): Vec3 {
  const yaw = (ISO_YAW_DEG * Math.PI) / 180;
  const pitch = (ISO_PITCH_DEG * Math.PI) / 180;
  // Lacet autour de l'axe vertical (y), puis tangage autour de l'axe horizontal (x).
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v.x * cy + v.z * sy;
  const z1 = -v.x * sy + v.z * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = v.y * cp - z1 * sp;
  const z2 = v.y * sp + z1 * cp;
  return { x: x1, y: y2, z: z2 };
}

function rotate(v: Vec3, view: Exclude<ProjectionView, "auto">): Vec3 {
  if (view === "iso") return isoRotate(v);
  switch (view) {
    case "xy":
      return { x: v.x, y: v.y, z: v.z };
    case "-xy":
      return { x: -v.x, y: v.y, z: -v.z };
    case "xz":
      // On regarde selon -y : x reste horizontal, z devient vertical, y devient la profondeur.
      return { x: v.x, y: v.z, z: v.y };
    case "-xz":
      return { x: -v.x, y: v.z, z: -v.y };
    case "yz":
      return { x: v.y, y: v.z, z: v.x };
    case "-yz":
      return { x: -v.y, y: v.z, z: -v.x };
  }
}

/** Étendue (max − min) projetée sur un axe, sans arrondi. */
function spread(points: ReadonlyArray<Vec3>, axis: keyof Vec3): number {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const v = p[axis];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return Number.isFinite(min) && Number.isFinite(max) ? max - min : 0;
}

/**
 * Choisit le point de vue qui étale le plus la structure, à égalité de score le premier de
 * l'ordre canonique (déterminisme). Le score compare la plus petite dimension apparente : on
 * préfère un dessin large **et** haut, pas seulement large.
 */
export function chooseView(atoms: ReadonlyArray<Vec3>): Exclude<ProjectionView, "auto"> {
  if (atoms.length === 0) return "xy";
  const candidates: Array<Exclude<ProjectionView, "auto">> = ["xy", "xz", "yz", "iso"];
  let best: Exclude<ProjectionView, "auto"> = "xy";
  let bestHidden = Infinity;
  let bestArea = -1;
  let bestSum = -1;
  for (const view of candidates) {
    const rotated = atoms.map((a) => rotate(a, view));
    const w = spread(rotated, "x");
    const h = spread(rotated, "y");
    // Atomes indiscernables dans ce point de vue : critère principal. Un dessin qui superpose
    // des atomes ne montre pas la structure, quelle que soit sa taille.
    const hidden = hiddenAtoms(rotated);
    const area = w * h;
    const sum = w + h;
    const better =
      hidden < bestHidden ||
      (hidden === bestHidden && area > bestArea + 1e-12) ||
      (hidden === bestHidden && Math.abs(area - bestArea) <= 1e-12 && sum > bestSum + 1e-12);
    if (better) {
      bestHidden = hidden;
      bestArea = area;
      bestSum = sum;
      best = view;
    }
  }
  return best;
}

/**
 * Nombre d'atomes qui tombent à la même position qu'un autre, en tolérant une échelle relative.
 * Utilisé pour départager les points de vue : on préfère celui qui **sépare** le plus d'atomes.
 */
function hiddenAtoms(rotated: ReadonlyArray<Vec3>): number {
  if (rotated.length < 2) return 0;
  let extent = 0;
  for (const axis of ["x", "y"] as const) extent = Math.max(extent, spread(rotated, axis));
  if (extent <= 0) return rotated.length - 1;
  const tol = extent * 0.01;
  let count = 0;
  for (let i = 0; i < rotated.length; i++) {
    const a = rotated[i] as Vec3;
    for (let j = i + 1; j < rotated.length; j++) {
      const b = rotated[j] as Vec3;
      if (Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol) {
        count += 1;
        break;
      }
    }
  }
  return count;
}

/**
 * Projette des atomes 3D en 2D selon un point de vue orthographique.
 *
 * @param atoms Coordonnées source, dans l'ordre des atomes du fichier.
 * @param view  Point de vue demandé, `auto` pour laisser le module choisir.
 */
export function project2d(atoms: ReadonlyArray<Vec3>, view: ProjectionView = "auto"): ProjectionResult {
  const resolved: Exclude<ProjectionView, "auto"> = view === "auto" ? chooseView(atoms) : view;
  const rotated = atoms.map((a) => rotate(a, resolved));
  const points: ProjectPoint[] = rotated.map((r, i) => ({
    x: r.x,
    // Repère écran : l'axe vertical descend, donc on inverse.
    y: -r.y,
    depth: r.z,
    sourceIndex: i + 1,
  }));
  const depthSpan = spread(rotated, "z");
  const drawOrder = points
    .map((p, i) => ({ i, depth: p.depth }))
    // Du plus lointain au plus proche ; l'indice départage les profondeurs égales (stabilité).
    .sort((a, b) => (a.depth === b.depth ? a.i - b.i : a.depth - b.depth))
    .map((e) => e.i);
  return {
    view: resolved,
    points,
    drawOrder,
    depthSpan,
    // Seuil : en dessous de 1 % de l'étendue totale, la structure est considérée plane
    // (structures 2D dont les z valent tous 0, par exemple).
    isVolumetric: depthSpan > 1e-9 * Math.max(1, maxAbs(points)),
  };
}

function maxAbs(points: ReadonlyArray<ProjectPoint>): number {
  let m = 0;
  for (const p of points) {
    m = Math.max(m, Math.abs(p.x), Math.abs(p.y));
  }
  return m;
}

/**
 * Recouvrements de la projection : atomes distincts tombant à la même position à l'écran.
 *
 * L'interface s'en sert pour **le dire** (« N atomes se superposent dans ce point de vue ») au lieu
 * de laisser croire à une molécule plus petite qu'elle n'est. La tolérance est relative à
 * l'étendue du dessin : elle exprime « indiscernables à l'échelle de l'affichage », pas une
 * proximité chimique.
 */
export function collisions(points: ReadonlyArray<ProjectPoint>, relativeTolerance = 0.01): number[][] {
  if (points.length === 0) return [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const extent = Math.max(maxX - minX, maxY - minY, 1e-9);
  const tol = extent * relativeTolerance;
  const groups: number[][] = [];
  const assigned = new Set<number>();
  for (let i = 0; i < points.length; i++) {
    if (assigned.has(i)) continue;
    const group = [i];
    for (let j = i + 1; j < points.length; j++) {
      if (assigned.has(j)) continue;
      const a = points[i] as ProjectPoint;
      const b = points[j] as ProjectPoint;
      if (Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol) {
        group.push(j);
        assigned.add(j);
      }
    }
    if (group.length > 1) {
      assigned.add(i);
      groups.push(group);
    }
  }
  return groups;
}
