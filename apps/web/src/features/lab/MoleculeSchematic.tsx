/**
 * Schéma animé d'une molécule (motif pédagogique) : atomes colorés, liaisons, apparition
 * séquentielle des atomes. Les coordonnées proviennent du moteur (`moleculeSchematic`) ;
 * le composant ne calcule aucune géométrie.
 */
import { elementColor } from "@nexus-lab/chemistry";
import type { MiniStructure } from "@nexus-lab/wetlab-engine";

interface Props {
  structure: MiniStructure;
  /** Nombre d'atomes déjà affichés (animation). `undefined` = tout afficher. */
  visibleAtoms?: number;
  /** Libellé lu par les lecteurs d'écran. */
  labelFr: string;
  height?: number;
}

const W = 420;

export function MoleculeSchematic({ structure, visibleAtoms, labelFr, height = 220 }: Props) {
  const atoms = structure.atoms;
  if (atoms.length === 0) return null;
  const xs = atoms.map((a) => a.x);
  const ys = atoms.map((a) => a.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(1.2, maxX - minX);
  const spanY = Math.max(1.2, maxY - minY);
  const scale = Math.min((W - 80) / spanX, (height - 60) / spanY, 110);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const px = (x: number) => W / 2 + (x - cx) * scale;
  const py = (y: number) => height / 2 - (y - cy) * scale;
  const limit = visibleAtoms ?? atoms.length;

  return (
    <svg className="lab-schematic" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={labelFr} data-testid="lab-schematic">
      {structure.bonds.map((b, i) => {
        const a1 = atoms[b.a - 1];
        const a2 = atoms[b.b - 1];
        if (!a1 || !a2 || b.a > limit || b.b > limit) return null;
        const x1 = px(a1.x);
        const y1 = py(a1.y);
        const x2 = px(a2.x);
        const y2 = py(a2.y);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 3.2;
        const ny = (dx / len) * 3.2;
        return (
          <g key={`bond-${i}`} className="lab-schematic__bond" style={{ animationDelay: `${i * 90}ms` }}>
            {b.order === 1 && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9fb3d1" strokeWidth="2.6" />}
            {b.order === 2 && (
              <>
                <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#9fb3d1" strokeWidth="2.2" />
                <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#9fb3d1" strokeWidth="2.2" />
              </>
            )}
            {b.order >= 3 && (
              <>
                <line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#9fb3d1" strokeWidth="1.8" />
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9fb3d1" strokeWidth="1.8" />
                <line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#9fb3d1" strokeWidth="1.8" />
              </>
            )}
          </g>
        );
      })}
      {atoms.map((a, i) => {
        if (i + 1 > limit) return null;
        const isH = a.symbol === "H";
        const r = isH ? 10 : 15;
        return (
          <g key={`atom-${i}`} className="lab-schematic__atom" style={{ animationDelay: `${i * 60}ms` }}>
            <circle cx={px(a.x)} cy={py(a.y)} r={r} fill={elementColor(a.symbol)} fillOpacity={isH ? 0.75 : 0.9} stroke="#0b1223" strokeWidth="1.4" />
            <text x={px(a.x)} y={py(a.y) + 4} textAnchor="middle" fontSize={isH ? 9 : 11} fontWeight="700" fill="#08111f">
              {a.symbol}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
