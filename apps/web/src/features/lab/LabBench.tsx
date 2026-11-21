/**
 * Représentation SVG animée de la paillasse : verrerie, niveau de liquide, couleur, bulles,
 * précipité et tourbillons d'agitation.
 *
 * Toutes les valeurs affichées proviennent du moteur (`LabAnimationFrame`) ou de l'état de
 * solution calculé : le composant n'invente aucune animation ni aucune mesure.
 */
import type { CSSProperties } from "react";
import { elementColor } from "@nexus-lab/chemistry";
import type { LabAnimationFrame, VesselSpec } from "@nexus-lab/wetlab-engine";

export interface BenchSpecies {
  speciesId: string;
  formula: string;
  symbol: string;
  mol: number;
}

interface Props {
  vessel: VesselSpec;
  frame: LabAnimationFrame | null;
  colorHex: string;
  colorLabelFr: string;
  turbidity: number;
  /** Espèces présentes (pour le badge « contenu »). */
  species: BenchSpecies[];
  /** Instruments posés (pH-mètre, thermomètre, burette…). */
  tools: string[];
  temperatureC: number;
  ph: number | null;
}

const VIEW_W = 320;
const VIEW_H = 300;

/** Géométrie du récipient selon sa forme (coordonnées SVG). */
function vesselGeometry(shape: VesselSpec["shape"]) {
  switch (shape) {
    case "erlenmeyer":
      return { path: "M132 46 H188 V104 L226 222 A14 14 0 0 1 212 242 H108 A14 14 0 0 1 94 222 L132 104 Z", inner: { x: 100, y: 200, w: 120, h: 40 } };
    case "tube":
      return { path: "M136 40 H184 V214 A24 24 0 0 1 160 238 A24 24 0 0 1 136 214 Z", inner: { x: 140, y: 150, w: 40, h: 84 } };
    case "flask":
      return { path: "M138 44 H182 V96 L214 202 A20 20 0 0 1 195 228 H125 A20 20 0 0 1 106 202 L138 96 Z", inner: { x: 128, y: 180, w: 64, h: 44 } };
    case "dish":
      return { path: "M70 120 H250 A10 10 0 0 1 250 236 H70 A10 10 0 0 1 70 120 Z", inner: { x: 78, y: 176, w: 164, h: 56 } };
    case "beaker":
    default:
      return { path: "M104 60 H216 V222 A16 16 0 0 1 200 238 H120 A16 16 0 0 1 104 222 Z", inner: { x: 110, y: 150, w: 100, h: 84 } };
  }
}

export function LabBench({
  vessel,
  frame,
  colorHex,
  colorLabelFr,
  turbidity,
  species,
  tools,
  temperatureC,
  ph,
}: Props) {
  const geo = vesselGeometry(vessel.shape);
  const fill = Math.max(0, Math.min(1, frame?.fillLevel ?? 0));
  const innerH = geo.inner.h;
  const liquidH = Math.round(innerH * fill);
  const liquidY = geo.inner.y + (innerH - liquidH);
  const bubbles = Math.round((frame?.bubbleIntensity ?? 0) * 7);
  const swirls = frame?.swirl ?? [];
  const gravity = 1.8 * Math.max(0.25, fill);

  return (
    <svg
      className="lab-bench"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`${vessel.labelFr} — ${colorLabelFr}, remplissage ${Math.round(fill * 100)} %`}
      data-testid="lab-bench"
    >
      <defs>
        <linearGradient id="lab-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.02" />
        </linearGradient>
        <clipPath id="lab-clip">
          <path d={geo.path} />
        </clipPath>
      </defs>

      {/* Plan de travail */}
      <rect x="24" y="246" width="272" height="10" rx="4" fill="#16243c" stroke="#2a3b56" strokeWidth="1" />
      <rect x="44" y="256" width="12" height="26" rx="3" fill="#1b2b45" />
      <rect x="264" y="256" width="12" height="26" rx="3" fill="#1b2b45" />

      {/* Verrerie */}
      <path d={geo.path} fill="url(#lab-glass)" stroke="#9fb3d1" strokeWidth="2.2" />

      {/* Liquide */}
      <g clipPath="url(#lab-clip)">
        <rect
          x={geo.inner.x - 8}
          y={liquidY}
          width={geo.inner.w + 16}
          height={liquidH + 6}
          fill={colorHex}
          fillOpacity={0.78}
          className="lab-bench__liquid"
          style={{ transition: "y 420ms ease, height 420ms ease, fill 320ms ease" }}
        />
        {/* Surface du liquide */}
        {liquidH > 0 && (
          <rect x={geo.inner.x - 8} y={liquidY} width={geo.inner.w + 16} height="3" fill="#ffffff" fillOpacity="0.35" />
        )}
        {/* Précipité (dépôt au fond) */}
        {turbidity > 0.02 && (
          <rect
            x={geo.inner.x - 8}
            y={geo.inner.y + innerH - Math.max(6, innerH * turbidity * 0.5)}
            width={geo.inner.w + 16}
            height={Math.max(6, innerH * turbidity * 0.5)}
            fill={colorHex}
            fillOpacity={0.55}
            stroke="#ffffff"
            strokeOpacity="0.25"
            data-testid="lab-bench-precipitate"
          />
        )}
        {/* Tourbillons d'agitation */}
        {swirls.map((s, i) => (
          <circle
            key={i}
            cx={geo.inner.x + geo.inner.w * s.x}
            cy={geo.inner.y + innerH * 0.55 + innerH * 0.35 * s.y}
            r={innerH * s.r}
            fill="#ffffff"
            fillOpacity={0.18}
            className="lab-bench__swirl"
          />
        ))}
        {/* Bulles */}
        {Array.from({ length: bubbles }).map((_, i) => {
          const x = geo.inner.x + 10 + ((i * 37) % Math.max(20, geo.inner.w - 20));
          const cy = geo.inner.y + innerH - 8 - ((i * 23) % Math.max(14, innerH - 20));
          return (
            <circle
              key={`b-${i}`}
              cx={x}
              cy={cy}
              r={2 + (i % 3)}
              fill="#ffffff"
              fillOpacity={0.7}
              className="lab-bench__bubble"
              style={
                {
                  "--rise": `${-innerH * 0.55}px`,
                  animationDelay: `${i * 120}ms`,
                  animationDuration: `${1400 + i * 90}ms`,
                } as CSSProperties
              }
            />
          );
        })}
      </g>

      {/* Graduations */}
      {Array.from({ length: 5 }).map((_, i) => {
        const y = geo.inner.y + (innerH * (i + 0.5)) / 5;
        return <line key={`g-${i}`} x1={geo.inner.x - 6} y1={y} x2={geo.inner.x + 6} y2={y} stroke="#cfe4ff" strokeOpacity="0.6" strokeWidth="1" />;
      })}

      {/* Instruments */}
      {tools.includes("phmetre") && (
        <g data-testid="lab-tool-phmetre">
          <rect x="18" y="60" width="74" height="46" rx="7" fill="#0d1729" stroke="#35e0ff" strokeWidth="1.4" />
          <text x="55" y="80" textAnchor="middle" fill="#9fb3d1" fontSize="9">
            pH-mètre
          </text>
          <text x="55" y="98" textAnchor="middle" fill="#35e0ff" fontSize="14" fontFamily="monospace" fontWeight="700">
            {ph === null ? "—" : ph.toFixed(2)}
          </text>
          <line x1="92" y1="86" x2="118" y2="150" stroke="#9fb3d1" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {tools.includes("thermometre") && (
        <g data-testid="lab-tool-thermometre">
          <line x1="238" y1="52" x2="238" y2="196" stroke="#9fb3d1" strokeWidth="4" strokeLinecap="round" />
          <circle cx="238" cy="202" r="7" fill="#ff5d7a" />
          <rect x="246" y="58" width="42" height="20" rx="4" fill="#0d1729" stroke="#ff5d7a" strokeWidth="1.2" />
          <text x="267" y="72" textAnchor="middle" fill="#ffd0d9" fontSize="10" fontFamily="monospace">
            {temperatureC} °C
          </text>
        </g>
      )}
      {tools.includes("burette") && (
        <g data-testid="lab-tool-burette">
          <rect x="282" y="34" width="16" height="150" rx="5" fill="rgba(255,255,255,0.05)" stroke="#9fb3d1" strokeWidth="1.6" />
          <rect x="284" y="60" width="12" height={Math.max(4, 110 - gravity * 20)} rx="3" fill="#35e0ff" fillOpacity="0.6" />
          <path d="M282 184 L298 184 L290 196 Z" fill="#9fb3d1" />
          <g className="lab-bench__drop" style={{ animationDuration: "1.6s" }}>
            <circle cx="290" cy="204" r="3" fill="#35e0ff" />
          </g>
        </g>
      )}
      {tools.includes("conductimetre") && (
        <g data-testid="lab-tool-conductimetre">
          <rect x="18" y="126" width="74" height="30" rx="6" fill="#0d1729" stroke="#9d7bff" strokeWidth="1.3" />
          <text x="55" y="146" textAnchor="middle" fill="#c9baff" fontSize="10" fontFamily="monospace">
            σ
          </text>
          <line x1="88" y1="150" x2="112" y2="186" stroke="#9d7bff" strokeWidth="2.5" />
        </g>
      )}
      {tools.includes("agitateur") && (
        <g data-testid="lab-tool-agitateur">
          <ellipse cx="160" cy="250" rx="46" ry="7" fill="#1b2b45" stroke="#35e0ff" strokeOpacity="0.5" />
          <rect x="150" y="246" width="20" height="6" rx="3" fill="#35e0ff" className="lab-bench__stir" />
        </g>
      )}
      {tools.includes("brulant") && (
        <g data-testid="lab-tool-brulant">
          <path d="M124 250 q8 -10 16 0 q8 -10 16 0 q8 -10 16 0 q8 -10 16 0" stroke="#ffb454" strokeWidth="2.4" fill="none" className="lab-bench__flame" />
        </g>
      )}

      {/* Étiquette de contenu */}
      <text x="160" y="286" textAnchor="middle" fill="#9fb3d1" fontSize="10">
        {vessel.labelFr} · {vessel.capacityMl} mL · {species.length} espèce(s)
      </text>
    </svg>
  );
}

/** Petit sélecteur d'atomes colorés (utilisé par l'atelier de molécules). */
export function AtomChip({ symbol, count }: { symbol: string; count?: number }) {
  const color = elementColor(symbol);
  return (
    <span className="lab-atom-chip" style={{ borderColor: color, color }}>
      <span className="lab-atom-chip__dot" style={{ background: color }} />
      {symbol}
      {typeof count === "number" && count > 1 ? <span className="mono">×{count}</span> : null}
    </span>
  );
}
