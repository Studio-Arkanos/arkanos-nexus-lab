/**
 * Graphiques et schémas du laboratoire (SVG pur, sans dépendance) :
 * - courbe de titrage pH / conductivité avec repère d'équivalence ;
 * - diagramme de transfert d'électrons (pile Fe/Cu) ;
 * - échelle de pH colorée avec position de l'indicateur.
 */
import type { LabOutput } from "@nexus-lab/wetlab-engine";

const W = 560;
const H = 240;
const PAD = { l: 44, r: 48, t: 18, b: 30 };

export function TitrationChart({ output }: { output: LabOutput }) {
  const pts = output.titrationCurve;
  if (pts.length < 2) {
    return <p className="mut small">Pas assez de points pour tracer une courbe (ajoutez un volume plus important).</p>;
  }
  const xs = pts.map((p) => p.volumeMl);
  const maxX = Math.max(...xs, 1);
  const minX = Math.min(...xs, 0);
  const spanX = Math.max(1, maxX - minX);
  const x = (v: number) => PAD.l + ((v - minX) / spanX) * (W - PAD.l - PAD.r);
  const yPh = (ph: number) => PAD.t + (1 - (Math.min(14, Math.max(0, ph)) / 14)) * (H - PAD.t - PAD.b);
  const maxCond = Math.max(...pts.map((p) => p.conductivity), 0.001);
  const yCond = (c: number) => PAD.t + (1 - Math.min(1, c / maxCond)) * (H - PAD.t - PAD.b);

  const phPath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.volumeMl).toFixed(1)},${yPh(p.ph).toFixed(1)}`).join(" ");
  const condPath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.volumeMl).toFixed(1)},${yCond(p.conductivity).toFixed(1)}`).join(" ");

  return (
    <svg className="lab-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Courbe de titrage : pH et conductivité en fonction du volume versé">
      {/* Grille */}
      {[0, 2, 4, 6, 8, 10, 12, 14].map((ph) => (
        <g key={ph}>
          <line x1={PAD.l} y1={yPh(ph)} x2={W - PAD.r} y2={yPh(ph)} stroke="#1d2c45" strokeWidth="1" />
          <text x={PAD.l - 8} y={yPh(ph) + 3} textAnchor="end" fill="#7f92ad" fontSize="9" fontFamily="monospace">
            {ph}
          </text>
        </g>
      ))}
      {/* Axe X */}
      <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} stroke="#2a3b56" />
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const v = minX + spanX * f;
        return (
          <g key={f}>
            <line x1={x(v)} y1={H - PAD.b} x2={x(v)} y2={H - PAD.b + 4} stroke="#2a3b56" />
            <text x={x(v)} y={H - PAD.b + 15} textAnchor="middle" fill="#7f92ad" fontSize="9" fontFamily="monospace">
              {v.toFixed(0)}
            </text>
          </g>
        );
      })}
      <text x={W - PAD.r + 6} y={H - PAD.b + 4} fill="#7f92ad" fontSize="9">
        mL
      </text>

      {/* Équivalence */}
      {output.equivalenceMl !== null && (
        <g data-testid="lab-chart-equivalence">
          <line x1={x(output.equivalenceMl)} y1={PAD.t} x2={x(output.equivalenceMl)} y2={H - PAD.b} stroke="#ffb454" strokeDasharray="4 3" strokeWidth="1.4" />
          <text x={x(output.equivalenceMl) + 4} y={PAD.t + 12} fill="#ffb454" fontSize="9">
            équivalence {output.equivalenceMl} mL
          </text>
        </g>
      )}

      {/* Courbes */}
      <path d={condPath} fill="none" stroke="#9d7bff" strokeWidth="1.6" strokeDasharray="5 3" opacity="0.85" />
      <path d={phPath} fill="none" stroke="#35e0ff" strokeWidth="2.2" />
      {pts.map((p, i) => (
        <circle key={i} cx={x(p.volumeMl)} cy={yPh(p.ph)} r="2.2" fill={p.colorHex} stroke="#0b1223" strokeWidth="0.8" />
      ))}

      <text x={PAD.l} y={PAD.t - 4} fill="#35e0ff" fontSize="9">
        pH
      </text>
      <text x={W - PAD.r - 88} y={PAD.t - 4} fill="#9d7bff" fontSize="9">
        conductivité
      </text>
    </svg>
  );
}

/** Diagramme de transfert d'électrons pour le couple Fe/Cu²⁺ (schéma, aucune mesure de pile réelle). */
export function ElectronTransferDiagram({ active }: { active: boolean }) {
  return (
    <svg className="lab-diagram" viewBox="0 0 460 190" role="img" aria-label="Schéma de transfert d'électrons entre le fer et les ions cuivre(II)">
      <rect x="18" y="40" width="140" height="110" rx="8" fill="#0d1729" stroke="#9fb3d1" />
      <text x="88" y="62" textAnchor="middle" fill="#cfe4ff" fontSize="11">
        Fer (Fe)
      </text>
      <text x="88" y="86" textAnchor="middle" fill="#ffb454" fontSize="10" fontFamily="monospace">
        Fe → Fe²⁺ + 2 e⁻
      </text>
      <text x="88" y="112" textAnchor="middle" fill="#7f92ad" fontSize="9">
        oxydation (anode)
      </text>
      <text x="88" y="134" textAnchor="middle" fill="#7f92ad" fontSize="9">
        E° = −0,44 V
      </text>

      <rect x="302" y="40" width="140" height="110" rx="8" fill="#0d1729" stroke="#9fb3d1" />
      <text x="372" y="62" textAnchor="middle" fill="#cfe4ff" fontSize="11">
        Solution de Cu²⁺
      </text>
      <text x="372" y="86" textAnchor="middle" fill="#3aa8ff" fontSize="10" fontFamily="monospace">
        Cu²⁺ + 2 e⁻ → Cu
      </text>
      <text x="372" y="112" textAnchor="middle" fill="#7f92ad" fontSize="9">
        réduction (cathode)
      </text>
      <text x="372" y="134" textAnchor="middle" fill="#7f92ad" fontSize="9">
        E° = +0,34 V
      </text>

      <line x1="158" y1="95" x2="302" y2="95" stroke="#2a3b56" strokeWidth="1.4" strokeDasharray="4 3" />
      {active && (
        <g className="lab-diagram__electrons">
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={168 + i * 44} cy="95" r="5" fill="#35e0ff" opacity="0.9">
              <animate attributeName="cx" values="158;302" dur="2.4s" begin={`${i * 0.8}s`} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      )}
      <text x="230" y="82" textAnchor="middle" fill="#35e0ff" fontSize="9">
        2 e⁻ · ΔE° = +0,78 V
      </text>
      <text x="230" y="168" textAnchor="middle" fill="#7f92ad" fontSize="9">
        Transfert spontané : le fer est oxydé, les ions Cu²⁺ sont réduits en cuivre métallique.
      </text>
    </svg>
  );
}

const PH_SCALE = [
  { ph: 0, color: "#ff2b2b" },
  { ph: 2, color: "#ff6b2b" },
  { ph: 4, color: "#ffb454" },
  { ph: 6, color: "#e8e34a" },
  { ph: 7, color: "#5ac078" },
  { ph: 8, color: "#35c9e0" },
  { ph: 10, color: "#3a7bff" },
  { ph: 12, color: "#7d5bff" },
  { ph: 14, color: "#b03bff" },
];

/** Échelle de pH colorée avec repère de la valeur calculée. */
export function PhScale({ ph }: { ph: number }) {
  const clamped = Math.min(14, Math.max(0, ph));
  const pct = (clamped / 14) * 100;
  return (
    <div className="lab-phscale" data-testid="lab-ph-scale">
      <div className="lab-phscale__bar">
        {PH_SCALE.slice(0, -1).map((s, i) => {
          const next = PH_SCALE[i + 1]!;
          return (
            <span
              key={s.ph}
              style={{
                flex: next.ph - s.ph,
                background: `linear-gradient(90deg, ${s.color}, ${next.color})`,
              }}
            />
          );
        })}
        <span className="lab-phscale__marker" style={{ left: `${pct}%` }} aria-hidden="true" />
      </div>
      <div className="lab-phscale__ticks mono small">
        {[0, 2, 4, 6, 7, 8, 10, 12, 14].map((v) => (
          <span key={v} style={{ left: `${(v / 14) * 100}%` }}>
            {v}
          </span>
        ))}
      </div>
      <p className="small mut" style={{ marginTop: 6 }}>
        pH calculé : <strong className="mono">{ph.toFixed(2)}</strong> — échelle purement pédagogique (25 °C).
      </p>
    </div>
  );
}
