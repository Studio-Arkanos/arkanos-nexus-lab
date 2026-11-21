/**
 * Lecture dynamique d'une maille cristalline : croissance, dilatation et déformation.
 *
 * La scène est purement déterministe : chaque image est une fonction du temps `t` passé au moteur,
 * jamais d'un aléatoire. Les grandeurs physiques (paramètre de maille, compacité, densité) restent
 * celles du solveur `crystal-lattice-solver` ; l'animation ne fait que les mettre en scène.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { CrystalLatticeResult, CrystalSystemKey } from "@nexus-lab/materials-engine";
import { Badge, Notice, Panel } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { fmtNumber } from "@/i18n";

export const LATTICE_TIMELINE_FPS = 3;

export interface LatticeFrame {
  t: number;
  /** Échelle de la maille (1 = paramètre mesuré). */
  scale: number;
  /** Fraction de sites occupés (0 → 1) : cristallisation progressive. */
  occupancy: number;
  /** Déformation relative (cisaillement pédagogique, ±8 %). */
  strain: number;
  captionFr: string;
}

/** Chronologie déterministe : germination → croissance → dilatation thermique → relaxation. */
export function buildLatticeTimeline(system: CrystalSystemKey, frames = 12): LatticeFrame[] {
  const out: LatticeFrame[] = [];
  const n = Math.max(2, Math.round(frames));
  for (let i = 0; i < n; i++) {
    const t = Number(((i / (n - 1)) * 4).toFixed(3));
    const growth = Math.min(1, i / Math.max(1, Math.floor(n * 0.45)));
    const thermal = Math.sin((i / (n - 1)) * Math.PI) * 0.04;
    const strain = Math.sin((i / (n - 1)) * Math.PI * 2) * 0.008;
    const captionFr =
      i === 0
        ? "Germe initial : un seul motif dans la maille."
        : growth < 1
          ? `Croissance — ${Math.round(growth * 100)} % des sites occupés.`
          : i === n - 1
            ? "Relaxation : la maille revient à son paramètre mesuré."
            : `Dilatation thermique illustrée (+${(thermal * 100).toFixed(1)} % sur a).`;
    out.push({
      t,
      scale: 1 + thermal,
      occupancy: growth,
      strain,
      captionFr: `${captionFr} (${system.toUpperCase()})`,
    });
  }
  return out;
}

/** Coordonnées des sites de la maille, en fractions de l'arête (0 → 1). */
function latticeSites(system: CrystalSystemKey): Array<{ x: number; y: number; label?: string }> {
  const corners = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
  ];
  switch (system) {
    case "bcc":
      return [...corners, { x: 0.5, y: 0.5, label: "centre" }];
    case "fcc":
    case "rocksalt":
      return [...corners, { x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }, { x: 1, y: 0.5, label: "faces" }];
    case "diamond":
      return [...corners, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }, { x: 0.25, y: 0.75, label: "interstice" }, { x: 0.75, y: 0.25 }];
    case "hcp":
      return [
        { x: 0.5, y: 0.12 },
        { x: 0.18, y: 0.55 },
        { x: 0.82, y: 0.55 },
        { x: 0.5, y: 0.88, label: "prisme" },
      ];
    case "sc":
    default:
      return corners;
  }
}

interface Props {
  result: CrystalLatticeResult | null;
  system: CrystalSystemKey;
  symbol: string;
}

export function CrystalAnimationPanel({ result, system, symbol }: Props) {
  const frames = useMemo(() => buildLatticeTimeline(system, 12), [system]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [system]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setIndex((i) => {
        if (i + 1 >= frames.length) {
          window.clearInterval(id);
          setPlaying(false);
          return frames.length - 1;
        }
        return i + 1;
      });
    }, 1000 / LATTICE_TIMELINE_FPS);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  const frame = frames[Math.min(index, frames.length - 1)]!;
  const sites = useMemo(() => latticeSites(system), [system]);
  const occupied = Math.round(sites.length * frame.occupancy);

  // Boîte projetée : 220 × 220 px, mise à l'échelle puis cisaillement.
  const size = 220;
  const pad = 26;
  const side = size - pad * 2;
  const project = (p: { x: number; y: number }) => {
    const sx = p.x + frame.strain * p.y;
    return { x: pad + sx * side * frame.scale * 0.86, y: pad + p.y * side * frame.scale * 0.86 };
  };

  const a = result?.a_A;
  const density = result?.theoreticalDensity_g_cm3;
  const packing = result?.atomicPackingFactor;

  return (
    <Panel
      title="Animation de la maille"
      notch
      action={
        <div className="row">
          <Badge tone="cy">
            image {index + 1} / {frames.length}
          </Badge>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => {
              if (!playing && index >= frames.length - 1) setIndex(0);
              setPlaying((p) => !p);
            }}
          >
            <Icon name={playing ? "pause" : "play"} size={14} /> {playing ? "Pause" : "Lire"}
          </button>
        </div>
      }
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Maille ${system} de ${symbol}, ${frame.captionFr}`}
        className="mat-lattice-scene"
        data-testid="mat-lattice-scene"
      >
        <defs>
          <radialGradient id="mat-site-glow">
            <stop offset="0%" stopColor="#35e0ff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#35e0ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Arêtes de la maille */}
        {[
          [0, 0, 1, 0],
          [0, 1, 1, 1],
          [0, 0, 0, 1],
          [1, 0, 1, 1],
        ].map(([x1, y1, x2, y2], i) => {
          const p1 = project({ x: x1!, y: y1! });
          const p2 = project({ x: x2!, y: y2! });
          return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#2d4667" strokeWidth="1.4" strokeDasharray="4 4" />;
        })}

        {sites.map((s, i) => {
          const on = i < occupied;
          const p = project(s);
          return (
            <g key={i} opacity={on ? 1 : 0.22} style={{ transition: "opacity 240ms ease" }}>
              <circle cx={p.x} cy={p.y} r={on ? 17 : 11} fill="url(#mat-site-glow)" />
              <circle cx={p.x} cy={p.y} r={on ? 8 : 5} fill={on ? "#35e0ff" : "#41597a"} stroke="#0a1424" strokeWidth="1.2" />
            </g>
          );
        })}

        <text x={pad} y={size - 6} fill="#7f95b5" fontSize="10" fontFamily="monospace">
          {symbol} · {system} · occupation {Math.round(frame.occupancy * 100)} % · a×{frame.scale.toFixed(3)}
        </text>
      </svg>

      <div className="lab-anim__captions" style={{ marginTop: 8 }}>
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={index}
          aria-label="Image de l'animation de maille"
          onChange={(e) => {
            setPlaying(false);
            setIndex(Number(e.target.value));
          }}
        />
        <p className="small mut" style={{ margin: "6px 0 0" }}>
          {frame.captionFr} · t = {frame.t} s
        </p>
      </div>

      {reduced.current && (
        <Notice kind="info">
          Animation réduite demandée par le système : utilisez le curseur pour parcourir les images.
        </Notice>
      )}

      <div className="grid-2" style={{ marginTop: 10 }}>
        <div>
          <span className="kicker">Paramètre de maille</span>
          <p className="mono" style={{ margin: 0 }}>
            {a === undefined ? "—" : `${fmtNumber(a, 3)} Å`}
          </p>
        </div>
        <div>
          <span className="kicker">Compacité</span>
          <p className="mono" style={{ margin: 0 }}>
            {packing === undefined ? "—" : `${fmtNumber(packing * 100, 1)} %`}
          </p>
        </div>
        <div>
          <span className="kicker">Masse volumique</span>
          <p className="mono" style={{ margin: 0 }}>
            {density === undefined ? "—" : `${fmtNumber(density, 3)} g/cm³`}
          </p>
        </div>
        <div>
          <span className="kicker">Sites représentés</span>
          <p className="mono" style={{ margin: 0 }}>
            {occupied} / {sites.length}
          </p>
        </div>
      </div>
    </Panel>
  );
}
