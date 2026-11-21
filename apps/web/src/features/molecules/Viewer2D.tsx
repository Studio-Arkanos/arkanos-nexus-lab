import { useId, useMemo, useState } from "react";
import { useDict } from "@/i18n";
import { parseSdf, collisions, project2d, type ProjectionView, type SdfMolecule } from "@/scientific/sdf";
import { Notice } from "@/components/ui";
import { elementColor } from "@/scientific/elementColors";

/**
 * Rendu 2D (SVG) d'une structure, à partir des coordonnées de dessin d'un SDF 2D **ou** d'une
 * structure 3D projetée.
 *
 * Règles de représentation (topologie standard, comme dans un manuel) :
 * - Hydrogènes portés par un carbone : masqués.
 * - Hydrogènes portés par un hétéroatome : repliés dans l'étiquette (OH, NH₂…).
 * - Carbones : sommets implicites, sauf s'ils n'ont aucun voisin visible (CH₄).
 *
 * Rien n'est calculé chimiquement ici : les coordonnées viennent de la source. Quand la source est
 * une structure 3D, `projection-2d-v1` choisit un point de vue et projette orthogonalement — sans
 * inventer aucune coordonnée. Voir `packages/chemistry/src/projection2d.ts`.
 */

interface VisibleAtom {
  index: number;
  symbol: string;
  x: number;
  y: number;
  hCount: number;
  charge: number;
  visibleDegree: number;
  /** Profondeur issue de la projection (0 pour un dessin 2D natif). */
  depth: number;
}

interface SceneBond {
  a: VisibleAtom;
  b: VisibleAtom;
  order: number;
}

export function buildScene(mol: SdfMolecule, view: ProjectionView = "auto") {
  const neighbors = new Map<number, number[]>();
  for (const b of mol.bonds) {
    neighbors.set(b.a, [...(neighbors.get(b.a) ?? []), b.b]);
    neighbors.set(b.b, [...(neighbors.get(b.b) ?? []), b.a]);
  }
  const bySym = (i: number) => mol.atoms[i - 1]?.symbol ?? "";
  const hidden = new Set<number>();
  for (const a of mol.atoms) {
    if (a.symbol !== "H") continue;
    const nb = neighbors.get(a.index) ?? [];
    // on masque H lié à un atome lourd (C ou hétéroatome) ; H–H (dihydrogène) reste visible
    if (nb.length === 1 && bySym(nb[0] as number) !== "H") hidden.add(a.index);
  }

  // Projection orthographique : utile seulement si la source a une réelle profondeur.
  const projection = project2d(
    mol.atoms.map((a) => ({ x: a.x, y: a.y, z: a.z })),
    view,
  );

  const atoms: VisibleAtom[] = [];
  for (const a of mol.atoms) {
    if (hidden.has(a.index)) continue;
    const nb = neighbors.get(a.index) ?? [];
    const hCount = nb.filter((n) => hidden.has(n)).length;
    const visibleDegree = nb.filter((n) => !hidden.has(n)).length;
    const p = projection.points[a.index - 1] as { x: number; y: number; depth: number };
    atoms.push({
      index: a.index,
      symbol: a.symbol,
      x: p.x,
      y: p.y,
      hCount,
      charge: a.charge,
      visibleDegree,
      depth: p.depth,
    });
  }
  const pos = new Map(atoms.map((a) => [a.index, a]));
  const bonds: SceneBond[] = [];
  for (const b of mol.bonds) {
    const a = pos.get(b.a);
    const bb = pos.get(b.b);
    if (!a || !bb) continue;
    bonds.push({ a, b: bb, order: b.order });
  }
  // Les recouvrements ne concernent que les atomes **dessinés** : un hydrogène masqué ne gêne pas
  // la lecture du schéma et ne doit donc jamais déclencher l'avertissement.
  const visiblePoints = atoms.map((a) => ({ x: a.x, y: -a.y, depth: a.depth, sourceIndex: a.index }));
  const overlaps = collisions(visiblePoints);
  return {
    atoms,
    bonds,
    view: projection.view,
    isVolumetric: projection.isVolumetric,
    depthSpan: projection.depthSpan,
    /** Nombre d'atomes qui se superposent à l'écran dans ce point de vue. */
    overlappingAtoms: overlaps.reduce((s, g) => s + g.length, 0),
  };
}

const CHARGE_SUPerscript: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "−": "⁻",
};

const VIEW_LABELS: Record<ProjectionView, string> = {
  auto: "Auto",
  xy: "Face XY",
  xz: "Face XZ",
  yz: "Face YZ",
  "-xy": "Arrière XY",
  "-xz": "Arrière XZ",
  "-yz": "Arrière YZ",
  iso: "Oblique",
};

export function Viewer2D({
  sdf,
  height = 320,
  controls = false,
}: {
  sdf: string;
  height?: number;
  /** Affiche le sélecteur de point de vue et le zoom (utile pour les structures 3D projetées). */
  controls?: boolean;
}) {
  const d = useDict();
  const [view, setView] = useState<ProjectionView>("auto");
  const [zoom, setZoom] = useState(1);
  const titleId = useId();

  const parsed = useMemo(() => parseSdf(sdf), [sdf]);
  const scene = useMemo(() => (parsed.ok ? buildScene(parsed.value, view) : null), [parsed, view]);

  if (!parsed.ok || !scene) {
    return <Notice kind="error">{parsed.ok ? d.status.error : parsed.error}</Notice>;
  }
  const { atoms, bonds } = scene;

  const xs = atoms.map((a) => a.x);
  const ys = atoms.map((a) => a.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const pad = 36;
  const width = 480;
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY, 60) * zoom;
  const offX = (width - spanX * scale) / 2 - minX * scale;
  const offY = (height - spanY * scale) / 2 - minY * scale;
  const X = (x: number) => x * scale + offX;
  const Y = (y: number) => y * scale + offY;

  const showLabel = (a: VisibleAtom) => a.symbol !== "C" || a.visibleDegree === 0;

  /** Étiquette affichée dans le rectangle blanc : symbole + hydrogènes implicites. */
  const labelOf = (a: VisibleAtom) => {
    const h = a.hCount > 0 ? `H${a.hCount > 1 ? toSub(a.hCount) : ""}` : "";
    return `${a.symbol}${h}`;
  };

  const bondGeometry = (s1: VisibleAtom, s2: VisibleAtom) => {
    const x1 = X(s1.x);
    const y1 = Y(s1.y);
    const x2 = X(s2.x);
    const y2 = Y(s2.y);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    // Raccourcir pour ne pas dessiner sous une étiquette.
    const inset = (s: VisibleAtom) => (s.symbol !== "C" ? labelHalfWidth(labelOf(s)) + 2 : 0);
    const t1 = inset(s1) / len;
    const t2 = inset(s2) / len;
    return {
      x1: x1 + dx * t1,
      y1: y1 + dy * t1,
      x2: x2 - dx * t2,
      y2: y2 - dy * t2,
      ux: dx / len,
      uy: dy / len,
      // Normale unitaire.
      nx: -dy / len,
      ny: dx / len,
    };
  };

  // Ordre de dessin : liaisons d'abord (du fond vers l'avant), puis étiquettes.
  const orderedBonds = [...bonds].sort((p, q) => (p.a.depth + p.b.depth) / 2 - (q.a.depth + q.b.depth) / 2);
  const orderedLabels = atoms
    .filter(showLabel)
    .map((a) => ({ a, w: labelHalfWidth(labelOf(a)) * 2 }))
    .sort((p, q) => p.a.depth - q.a.depth);

  const overlapsNote =
    scene.overlappingAtoms > 0
      ? `${scene.overlappingAtoms} atome${scene.overlappingAtoms > 1 ? "s" : ""} se superposent dans ce point de vue.`
      : null;

  return (
    <div className="viewer2d-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="viewer2d"
        role="img"
        aria-labelledby={titleId}
        preserveAspectRatio="xMidYMid meet"
      >
        <title id={titleId}>{`${d.actions.view2d} — ${parsed.value.title || ""}`.trim()}</title>
        <rect width={width} height={height} fill="var(--bg2)" rx={8} />
        <g stroke="var(--tx)" strokeWidth={1.8} strokeLinecap="round" fill="none">
          {orderedBonds.map((b, i) => {
            const g = bondGeometry(b.a, b.b);
            const w = 3.2;
            if (b.order === 2) {
              return (
                <g key={i}>
                  <line x1={g.x1 + g.nx * w} y1={g.y1 + g.ny * w} x2={g.x2 + g.nx * w} y2={g.y2 + g.ny * w} />
                  <line x1={g.x1 - g.nx * w} y1={g.y1 - g.ny * w} x2={g.x2 - g.nx * w} y2={g.y2 - g.ny * w} />
                </g>
              );
            }
            if (b.order === 3) {
              return (
                <g key={i}>
                  <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} />
                  <line x1={g.x1 + g.nx * 5} y1={g.y1 + g.ny * 5} x2={g.x2 + g.nx * 5} y2={g.y2 + g.ny * 5} />
                  <line x1={g.x1 - g.nx * 5} y1={g.y1 - g.ny * 5} x2={g.x2 - g.nx * 5} y2={g.y2 - g.ny * 5} />
                </g>
              );
            }
            if (b.order === 4) {
              // Aromatique : trait plein + second trait pointillé, convention MOL (ordre 4).
              return (
                <g key={i}>
                  <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} />
                  <line
                    x1={g.x1 + g.nx * 5}
                    y1={g.y1 + g.ny * 5}
                    x2={g.x2 + g.nx * 5}
                    y2={g.y2 + g.ny * 5}
                    strokeDasharray="4 3"
                    opacity={0.7}
                  />
                </g>
              );
            }
            return <line key={i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} />;
          })}
        </g>
        <g fontFamily="var(--fb)" fontWeight={600} fontSize={15} textAnchor="middle">
          {orderedLabels.map(({ a, w }) => {
            const color = elementColor(a.symbol);
            const ch =
              a.charge !== 0
                ? `${Math.abs(a.charge) > 1 ? Math.abs(a.charge) : ""}${a.charge > 0 ? "+" : "−"}`
                : "";
            return (
              <g key={a.index}>
                <rect x={X(a.x) - w / 2} y={Y(a.y) - 10} width={w} height={20} rx={6} fill="var(--bg2)" />
                <text x={X(a.x)} y={Y(a.y) + 5} fill={color}>
                  {labelOf(a)}
                  {ch ? (
                    <tspan dy={-7} fontSize={10}>
                      {toSuper(ch)}
                    </tspan>
                  ) : null}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {controls ? (
        <div className="viewer2d-controls">
          <label className="viewer2d-field">
            <span>{d.molecules.viewer2d.view}</span>
            <select
              className="select"
              value={view}
              onChange={(e) => {
                setView(e.target.value as ProjectionView);
                setZoom(1);
              }}
            >
              {(Object.keys(VIEW_LABELS) as ProjectionView[]).map((v) => (
                <option key={v} value={v}>
                  {VIEW_LABELS[v]}
                </option>
              ))}
            </select>
          </label>
          <div className="viewer2d-zoom" role="group" aria-label={d.molecules.viewer2d.zoom}>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
              aria-label={d.molecules.viewer2d.zoomOut}
            >
              −
            </button>
            <span className="mono small">{Math.round(zoom * 100)} %</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))}
              aria-label={d.molecules.viewer2d.zoomIn}
            >
              +
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setZoom(1)}>
              {d.molecules.viewer2d.zoomReset}
            </button>
          </div>
        </div>
      ) : null}

      {controls || overlapsNote ? (
        <p className="mut small viewer2d-caption">
          {[scene.isVolumetric ? `${d.molecules.viewer2d.projected} (${scene.view})` : null, overlapsNote]
            .filter(Boolean)
            .join(" — ")}
        </p>
      ) : null}
    </div>
  );
}

function labelHalfWidth(text: string): number {
  return (text.length * 8.6 + 8) / 2;
}

function toSub(n: number): string {
  const map: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
  return String(n)
    .split("")
    .map((c) => map[c] ?? c)
    .join("");
}

function toSuper(text: string): string {
  return text
    .split("")
    .map((c) => CHARGE_SUPerscript[c] ?? c)
    .join("");
}
