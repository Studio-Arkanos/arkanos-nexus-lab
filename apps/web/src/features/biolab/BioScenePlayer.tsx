/**
 * Lecteur de schéma BioLab : affiche une `BioScene` calculée par le moteur.
 *
 * Le composant ne calcule aucune coordonnée : il rend les primitives SVG produites par
 * `@nexus-lab/biolab-engine` (modele `bio-scene-v1`) et laisse l'utilisateur parcourir les trames.
 * Les légendes permanentes et les limites sont toujours affichées, jamais masquées par l'animation.
 */
import { useEffect, useMemo, useState } from "react";
import type { BioScene, BioScenePrimitive } from "@nexus-lab/biolab-engine";
import { Icon } from "@/components/Icon";
import { useDict } from "@/i18n";
import { Badge, Notice, Panel } from "@/components/ui";

const SCENE_FPS = 1.5;

function Primitive({ p }: { p: BioScenePrimitive }) {
  const stroke = p.color;
  const fill = p.fill ?? "none";
  const width = p.width ?? 1.5;
  const opacity = p.opacity ?? 1;
  const dash = p.dash ? "5 4" : undefined;
  const link = { stroke, strokeWidth: width, fill, opacity, strokeDasharray: dash, strokeLinejoin: "round" as const };
  switch (p.kind) {
    case "rect":
      return (
        <rect
          x={p.x ?? 0}
          y={p.y ?? 0}
          width={p.w ?? 0}
          height={p.h ?? 0}
          rx={p.rx ?? 0}
          style={link}
        />
      );
    case "circle":
      return <circle cx={p.cx ?? 0} cy={p.cy ?? 0} r={p.r ?? 0} style={link} />;
    case "ellipse":
      return <ellipse cx={p.cx ?? 0} cy={p.cy ?? 0} rx={p.rx ?? 0} ry={p.ry ?? 0} style={link} />;
    case "line":
      return <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} style={link} />;
    case "polygon":
      return <polygon points={p.points} style={link} />;
    case "path":
      return <path d={p.points} style={link} />;
    case "arrow": {
      const x1 = p.x1 ?? 0;
      const y1 = p.y1 ?? 0;
      const x2 = p.x2 ?? 0;
      const y2 = p.y2 ?? 0;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const head = 6;
      const hx1 = x2 - head * Math.cos(angle - Math.PI / 7);
      const hy1 = y2 - head * Math.sin(angle - Math.PI / 7);
      const hx2 = x2 - head * Math.cos(angle + Math.PI / 7);
      const hy2 = y2 - head * Math.sin(angle + Math.PI / 7);
      return (
        <g opacity={opacity}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={width} strokeLinecap="round" />
          <polygon points={`${x2},${y2} ${hx1},${hy1} ${hx2},${hy2}`} fill={stroke} stroke="none" />
        </g>
      );
    }
    case "text":
      return (
        <text
          x={p.x ?? 0}
          y={p.y ?? 0}
          fill={stroke}
          fontSize={p.size ?? 11}
          textAnchor={p.anchor ?? "middle"}
          opacity={opacity}
          style={{ userSelect: "none" }}
        >
          {p.text ?? ""}
        </text>
      );
  }
}

export function BioScenePlayer({
  scene,
  title,
  defaultPlaying = false,
}: {
  scene: BioScene;
  title?: string;
  defaultPlaying?: boolean;
}) {
  const d = useDict();
  const s = d.biolab.sims;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(defaultPlaying);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Respect de `prefers-reduced-motion` : pas de lecture automatique, l'utilisateur choisit la trame.
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    if (mq.matches) setPlaying(false);
    const handler = (e: MediaQueryListEvent) => {
      setReduceMotion(e.matches);
      if (e.matches) setPlaying(false);
    };
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  useEffect(() => {
    setIndex(0);
  }, [scene.kind, scene.frames.length]);

  useEffect(() => {
    if (!playing || reduceMotion) return;
    const id = window.setInterval(() => {
      setIndex((i) => {
        if (i + 1 >= scene.frames.length) {
          window.clearInterval(id);
          setPlaying(false);
          return scene.frames.length - 1;
        }
        return i + 1;
      });
    }, 1000 / SCENE_FPS);
    return () => window.clearInterval(id);
  }, [playing, reduceMotion, scene.frames.length]);

  const frame = useMemo(
    () => scene.frames[Math.min(index, scene.frames.length - 1)],
    [scene.frames, index],
  );

  if (!frame) return null;
  const annotations = showAnnotations ? (frame.annotations ?? []) : [];

  return (
    <Panel
      title={title ?? scene.titleFr}
      notch
      action={
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <Badge tone="cy">
            {index + 1} / {scene.frames.length}
          </Badge>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            disabled={reduceMotion}
            title={reduceMotion ? "Lecture automatique désactivée par prefers-reduced-motion" : undefined}
            onClick={() => {
              if (!playing && index >= scene.frames.length - 1) setIndex(0);
              setPlaying((p) => !p);
            }}
          >
            <Icon name={playing ? "pause" : "play"} size={14} /> {playing ? s.scenePause : s.scenePlay}
          </button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => {
              setPlaying(false);
              setIndex(0);
            }}
          >
            <Icon name="refresh" size={14} /> {s.sceneRestart}
          </button>
        </div>
      }
    >
      <svg
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        className="bio-scene"
        role="img"
        aria-label={`${scene.titleFr} — ${frame.captionFr}`}
        data-testid={`bio-scene-${scene.kind}`}
      >
        {frame.primitives.map((p, i) => (
          <Primitive key={i} p={p} />
        ))}
        {annotations.map((a) => (
          <g key={`${a.label}-${a.order}`}>
            <circle cx={a.x} cy={a.y} r={4} fill={a.color} />
            <text x={a.x + 8} y={a.y + 4} fill={a.color} fontSize={9.5} textAnchor="start">
              {a.label}
            </text>
          </g>
        ))}
      </svg>

      <div className="bio-scene__controls">
        <input
          type="range"
          min={0}
          max={Math.max(0, scene.frames.length - 1)}
          value={Math.min(index, scene.frames.length - 1)}
          aria-label={s.sceneFrame}
          onChange={(e) => {
            setPlaying(false);
            setIndex(Number(e.target.value));
          }}
        />
        <label className="row small" style={{ gap: 6 }}>
          <input
            type="checkbox"
            checked={showAnnotations}
            onChange={(e) => setShowAnnotations(e.target.checked)}
          />
          {s.sceneAnnotations}
        </label>
      </div>

      <p className="small" style={{ margin: "6px 0 0" }}>
        {frame.captionFr}
      </p>

      <div className="bio-scene__legend">
        {scene.legendFr.map((l) => (
          <span key={l} className="bio-scene__legend-item">
            <Icon name="info" size={12} /> {l}
          </span>
        ))}
      </div>

      <Notice kind="warn">
        <strong>{s.sceneLimitsHeading}</strong>
        <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
          {scene.limitationsFr.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Notice>

      <p className="small mut" style={{ margin: "8px 0 0" }}>
        {s.sceneModelPrefix} <span className="mono">{scene.modelVersion}</span>
        {reduceMotion ? " · lecture automatique désactivée (préférence d'accessibilité)" : ""}
      </p>
    </Panel>
  );
}
