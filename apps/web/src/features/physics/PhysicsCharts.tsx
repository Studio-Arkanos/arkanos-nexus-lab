/**
 * Tracés SVG de la section Physique (même approche que `LabCharts.tsx` : SVG pur, sans dépendance,
 * aucune animation qui consommerait un budget CPU sur un poste modeste).
 *
 * Les deux tracés sont **dérivés des points renvoyés par le moteur** : ils n'affirment rien que le
 * calcul ne fournisse. Aucune courbe de tendance n'est ajoutée, aucune valeur n'est extrapolée.
 */
import type { MechanicsPoint } from "@nexus-lab/physics-engine";

const W = 520;
const H = 260;
const PAD = { l: 46, r: 16, t: 16, b: 30 };

/** Boîte englobante des points, avec une marge nulle si la trajectoire est dégénérée. */
function bounds(points: readonly MechanicsPoint[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(...ys);
  return {
    minX,
    maxX: maxX === minX ? minX + 1 : maxX,
    minY,
    maxY: maxY === minY ? minY + 1 : maxY,
  };
}

export function TrajectoryChart({
  points,
  label,
  xUnit = "m",
  yUnit = "m",
}: {
  points: readonly MechanicsPoint[];
  label: string;
  xUnit?: string;
  yUnit?: string;
}) {
  if (points.length < 2) {
    return <p className="mut small">Pas assez de points pour tracer la trajectoire.</p>;
  }
  const b = bounds(points);
  const x = (v: number) => PAD.l + ((v - b.minX) / (b.maxX - b.minX)) * (W - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - ((v - b.minY) / (b.maxY - b.minY)) * (H - PAD.t - PAD.b);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg className="lab-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((f) => {
        const vy = b.minY + (b.maxY - b.minY) * f;
        return (
          <g key={`y${f}`}>
            <line x1={PAD.l} y1={y(vy)} x2={W - PAD.r} y2={y(vy)} stroke="#1d2c45" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(vy) + 3} textAnchor="end" fill="#7f92ad" fontSize="9" fontFamily="monospace">
              {vy.toFixed(1)}
            </text>
          </g>
        );
      })}
      <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} stroke="#2a3b56" />
      {ticks.map((f) => {
        const vx = b.minX + (b.maxX - b.minX) * f;
        return (
          <g key={`x${f}`}>
            <line x1={x(vx)} y1={H - PAD.b} x2={x(vx)} y2={H - PAD.b + 4} stroke="#2a3b56" />
            <text x={x(vx)} y={H - PAD.b + 15} textAnchor="middle" fill="#7f92ad" fontSize="9" fontFamily="monospace">
              {vx.toFixed(1)}
            </text>
          </g>
        );
      })}
      <text x={W - PAD.r} y={H - 4} textAnchor="end" fill="#7f92ad" fontSize="9" fontFamily="monospace">
        x ({xUnit})
      </text>
      <text x={PAD.l} y={PAD.t - 4} fill="#7f92ad" fontSize="9" fontFamily="monospace">
        y ({yUnit})
      </text>
      <path d={path} fill="none" stroke="#35e0ff" strokeWidth="2" />
      {points.map((p, i) =>
        i === 0 || i === points.length - 1 ? (
          <circle key={i} cx={x(p.x)} cy={y(p.y)} r="3.2" fill={i === 0 ? "#ffb454" : "#5dffa0"} />
        ) : null,
      )}
    </svg>
  );
}

/**
 * Graphique générique « y en fonction de t » : utilisé pour la chute libre (altitude) et le pendule
 * (angle ou déplacement horizontal). Une seule série, donc pas de légende ambiguë.
 */
export function SeriesChart({
  series,
  label,
  yUnit,
  yLabel,
}: {
  series: readonly MechanicsPoint[];
  label: string;
  yUnit: string;
  yLabel: string;
}) {
  if (series.length < 2) {
    return <p className="mut small">Pas assez de points pour tracer la courbe.</p>;
  }
  const tMax = Math.max(...series.map((p) => p.t)) || 1;
  const ys = series.map((p) => p.y);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanY = maxY === minY ? 1 : maxY - minY;
  const x = (t: number) => PAD.l + (t / tMax) * (W - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - ((v - minY) / spanY) * (H - PAD.t - PAD.b);
  const path = series.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");

  return (
    <svg className="lab-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const vy = minY + spanY * f;
        return (
          <g key={f}>
            <line x1={PAD.l} y1={y(vy)} x2={W - PAD.r} y2={y(vy)} stroke="#1d2c45" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(vy) + 3} textAnchor="end" fill="#7f92ad" fontSize="9" fontFamily="monospace">
              {vy.toFixed(2)}
            </text>
          </g>
        );
      })}
      <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} stroke="#2a3b56" />
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={`t${f}`}>
          <line x1={x(tMax * f)} y1={H - PAD.b} x2={x(tMax * f)} y2={H - PAD.b + 4} stroke="#2a3b56" />
          <text x={x(tMax * f)} y={H - PAD.b + 15} textAnchor="middle" fill="#7f92ad" fontSize="9" fontFamily="monospace">
            {(tMax * f).toFixed(2)}
          </text>
        </g>
      ))}
      <text x={W - PAD.r} y={H - 4} textAnchor="end" fill="#7f92ad" fontSize="9" fontFamily="monospace">
        t (s)
      </text>
      <text x={PAD.l} y={PAD.t - 4} fill="#7f92ad" fontSize="9" fontFamily="monospace">
        {yLabel} ({yUnit})
      </text>
      <path d={path} fill="none" stroke="#35e0ff" strokeWidth="2" />
    </svg>
  );
}
