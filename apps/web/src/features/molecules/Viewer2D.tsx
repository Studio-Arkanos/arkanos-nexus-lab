import { useMemo } from "react";
import { useDict } from "@/i18n";
import { parseSdf, type SdfMolecule } from "@/scientific/sdf";
import { Notice } from "@/components/ui";

/**
 * Rendu 2D (SVG) d'une structure à partir des coordonnées de dessin d'un SDF 2D.
 * - Hydrogènes portés par un carbone : masqués (représentation topologique).
 * - Hydrogènes portés par un hétéroatome : repliés dans l'étiquette (OH, NH₂…).
 * - Carbones : sommets implicites, sauf s'ils n'ont aucun voisin visible (CH₄).
 * Aucune géométrie n'est calculée ici : les coordonnées viennent de la source.
 */

const COLORS: Record<string, string> = {
  C: "#dff1ff",
  H: "#dff1ff",
  O: "#ff6b86",
  N: "#7fb8ff",
  S: "#ffe66d",
  P: "#ffb454",
  F: "#9cff9c",
  Cl: "#5dffa0",
  Br: "#d08a5a",
  I: "#c88cff",
  Na: "#c7a4ff",
  K: "#c7a4ff",
  Mg: "#8ef0d0",
  Ca: "#8ef0d0",
  Fe: "#ff9f6b",
  Zn: "#a9b8c8",
};

interface VisibleAtom {
  index: number;
  symbol: string;
  x: number;
  y: number;
  hCount: number;
  charge: number;
  visibleDegree: number;
}

export function buildScene(mol: SdfMolecule) {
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
  const atoms: VisibleAtom[] = [];
  for (const a of mol.atoms) {
    if (hidden.has(a.index)) continue;
    const nb = neighbors.get(a.index) ?? [];
    const hCount = nb.filter((n) => hidden.has(n)).length;
    const visibleDegree = nb.filter((n) => !hidden.has(n)).length;
    atoms.push({ index: a.index, symbol: a.symbol, x: a.x, y: -a.y, hCount, charge: a.charge, visibleDegree });
  }
  const bonds = mol.bonds.filter((b) => !hidden.has(b.a) && !hidden.has(b.b));
  return { atoms, bonds };
}

export function Viewer2D({ sdf, height = 320 }: { sdf: string; height?: number }) {
  const d = useDict();
  const parsed = useMemo(() => parseSdf(sdf), [sdf]);
  const scene = useMemo(() => (parsed.ok ? buildScene(parsed.value) : null), [parsed]);

  if (!parsed.ok || !scene) {
    return <Notice kind="error">{parsed.ok ? d.status.error : parsed.error}</Notice>;
  }
  const { atoms, bonds } = scene;
  const pos = new Map(atoms.map((a) => [a.index, a]));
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
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY, 60);
  const offX = (width - spanX * scale) / 2 - minX * scale;
  const offY = (height - spanY * scale) / 2 - minY * scale;
  const X = (x: number) => x * scale + offX;
  const Y = (y: number) => y * scale + offY;

  const showLabel = (a: VisibleAtom) => a.symbol !== "C" || a.visibleDegree === 0;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="viewer2d" role="img" aria-label={`${d.actions.view2d} — ${parsed.value.title || ""}`.trim()}>
      <rect width={width} height={height} fill="var(--bg2)" rx={8} />
      <g stroke="var(--tx)" strokeWidth={1.8} strokeLinecap="round">
        {bonds.map((b, i) => {
          const a1 = pos.get(b.a);
          const a2 = pos.get(b.b);
          if (!a1 || !a2) return null;
          const x1 = X(a1.x);
          const y1 = Y(a1.y);
          const x2 = X(a2.x);
          const y2 = Y(a2.y);
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * 3.2;
          const ny = (dx / len) * 3.2;
          // raccourcir vers les atomes étiquetés
          const t1 = showLabel(a1) ? 10 / len : 0;
          const t2 = showLabel(a2) ? 10 / len : 0;
          const sx1 = x1 + dx * t1;
          const sy1 = y1 + dy * t1;
          const sx2 = x2 - dx * t2;
          const sy2 = y2 - dy * t2;
          if (b.order === 2) {
            return (
              <g key={i}>
                <line x1={sx1 + nx} y1={sy1 + ny} x2={sx2 + nx} y2={sy2 + ny} />
                <line x1={sx1 - nx} y1={sy1 - ny} x2={sx2 - nx} y2={sy2 - ny} />
              </g>
            );
          }
          if (b.order === 3) {
            return (
              <g key={i}>
                <line x1={sx1} y1={sy1} x2={sx2} y2={sy2} />
                <line x1={sx1 + nx * 1.6} y1={sy1 + ny * 1.6} x2={sx2 + nx * 1.6} y2={sy2 + ny * 1.6} />
                <line x1={sx1 - nx * 1.6} y1={sy1 - ny * 1.6} x2={sx2 - nx * 1.6} y2={sy2 - ny * 1.6} />
              </g>
            );
          }
          if (b.order === 4) {
            return (
              <g key={i}>
                <line x1={sx1} y1={sy1} x2={sx2} y2={sy2} />
                <line x1={sx1 + nx * 1.8} y1={sy1 + ny * 1.8} x2={sx2 + nx * 1.8} y2={sy2 + ny * 1.8} strokeDasharray="4 3" opacity={0.7} />
              </g>
            );
          }
          return <line key={i} x1={sx1} y1={sy1} x2={sx2} y2={sy2} />;
        })}
      </g>
      <g fontFamily="var(--fb)" fontWeight={600} fontSize={15} textAnchor="middle">
        {atoms.filter(showLabel).map((a) => {
          const color = COLORS[a.symbol] ?? "#dff1ff";
          const label = a.symbol;
          const h = a.hCount > 0 ? `H${a.hCount > 1 ? toSub(a.hCount) : ""}` : "";
          const ch = a.charge !== 0 ? (Math.abs(a.charge) > 1 ? `${Math.abs(a.charge)}` : "") + (a.charge > 0 ? "+" : "−") : "";
          const text = `${label}${h}`;
          const w = text.length * 8.6 + 8;
          return (
            <g key={a.index}>
              <rect x={X(a.x) - w / 2} y={Y(a.y) - 10} width={w} height={20} rx={6} fill="var(--bg2)" />
              <text x={X(a.x)} y={Y(a.y) + 5} fill={color}>
                {text}
                {ch ? (
                  <tspan dy={-7} fontSize={10}>
                    {ch}
                  </tspan>
                ) : null}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function toSub(n: number): string {
  const map: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
  return String(n)
    .split("")
    .map((c) => map[c] ?? c)
    .join("");
}
