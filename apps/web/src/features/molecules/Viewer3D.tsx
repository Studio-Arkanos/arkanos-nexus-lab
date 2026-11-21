import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Structure3dOrigin } from "@nexus-lab/domain";
import { Icon } from "@/components/Icon";
import { Badge, Loading, Notice, useToast } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { usePreferences } from "@/app/PreferencesContext";
import { PROFILE_EFFECTS } from "@/services/capabilities";
import { useMediaQuery } from "@/services/network";
import { elementRepository } from "@/scientific/elementRepository";
import { elementColor } from "@/scientific/elementColors";
import { measure, type AtomPick, type Measurement } from "@/scientific/geometry3d";
import { parseSdf } from "@/scientific/sdf";
import { classifyError, createEngine, probeWebGL, type EngineAtom, type EngineFailure, type MoleculeEngine, type MolStyle, type Projection } from "./viewer3d/engine3dmol";

export type { MolStyle };

type Status = { kind: "booting" } | { kind: "ready" } | { kind: "failed"; failure: EngineFailure | { kind: "context-lost"; detail: string } };

export interface Viewer3DProps {
  sdf: string;
  moleculeId: string;
  moleculeName: string;
  origin: Structure3dOrigin;
  /** Rayons (Å) imposés par élément pour le style « espace rempli » (cristaux ioniques). */
  fixedRadii?: Record<string, number>;
  /** Orientation initiale personnalisée (degrés x, y) ; remplace le réglage par défaut de l'origine. */
  initialTilt?: { x: number; y: number };
  /** Libellé personnalisé facultatif pour le badge d'origine (ex. modèle éducatif B-ADN). */
  originBadgeText?: string;
  originTitleText?: string;
  /** Vue affichée à la place de la 3D si le moteur ne peut pas démarrer (jamais un écran vide). */
  fallback: ReactNode;
}

/**
 * Studio 3D : visualiseur interactif basé sur 3Dmol.js (adaptateur `viewer3d/engine3dmol.ts`).
 *
 * - Démarrage robuste : sonde WebGL, chargement différé avec nouvelles tentatives, aucun verrouillage
 *   définitif en 2D — chaque échec est expliqué et propose « Relancer la 3D ».
 * - Un seul contexte WebGL par montage, libéré au démontage ; perte de contexte détectée.
 * - Interactions : rotation/zoom/déplacement (souris, tactile, clavier), styles, étiquettes,
 *   rotation automatique (désactivée si « réduire les animations »), projection, mesures
 *   (distance / angle, calculées sur les coordonnées affichées), plein écran, export PNG.
 */
/**
 * Inclinaison initiale par origine (degrés) : une maille cubique vue selon un axe paraît plate et une
 * diatomique vue de face n'est qu'un trait ; les conformères PubChem sont déjà orientés selon leurs axes principaux.
 */
const INITIAL_TILT: Record<Structure3dOrigin, { x: number; y: number } | undefined> = {
  "pubchem-conformer": undefined,
  "nexus-diatomic-from-measured-re": { x: 12, y: -28 },
  "nexus-unit-cell-from-measured-lattice": { x: 22, y: -34 },
};

export function Viewer3D({ sdf, moleculeId, moleculeName, origin, fixedRadii, initialTilt, originBadgeText, originTitleText, fallback }: Viewer3DProps) {
  const d = useDict();
  const t = d.molecules.viewer3d;
  const toast = useToast();
  const { prefs, update, profile } = usePreferences();
  const systemReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const reduceMotion = prefs.reduceMotion || systemReducedMotion;
  const antialias = PROFILE_EFFECTS[profile].antialias3d;
  const effects = PROFILE_EFFECTS[profile].effects3d;
  const style = prefs.moleculeStyle;

  const shellRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MoleculeEngine | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "booting" });
  const [attempt, setAttempt] = useState(0);
  const [engineTick, setEngineTick] = useState(0);
  const [labels, setLabels] = useState(false);
  const [spin, setSpin] = useState(false);
  const [projection, setProjection] = useState<Projection>("perspective");
  const coarsePointer = useMediaQuery("(pointer: coarse)");
  const [hovered, setHovered] = useState<EngineAtom | null>(null);
  const [picks, setPicks] = useState<AtomPick[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const parsed = useMemo(() => parseSdf(sdf), [sdf]);
  const symbols = useMemo(() => (parsed.ok ? Object.keys(parsed.value.elementCounts) : []), [parsed]);
  const measurement: Measurement | null = useMemo(() => measure(picks), [picks]);

  /* ---------- Démarrage / arrêt du moteur ---------- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    setStatus({ kind: "booting" });
    const probe = probeWebGL();
    if (!probe.ok) {
      setStatus({ kind: "failed", failure: { kind: "webgl", detail: probe.detail } });
      return;
    }
    createEngine(host, {
      antialias,
      effects,
      reduceMotion,
      onHover: (atom) => setHovered(atom),
      onClick: (atom) => {
        setPicks((prev) => {
          const existing = prev.findIndex((p) => p.index === atom.index);
          if (existing >= 0) return prev.filter((_, i) => i !== existing);
          const base = prev.length >= 3 ? [] : prev;
          return [...base, { index: atom.index, symbol: atom.symbol, x: atom.x, y: atom.y, z: atom.z }];
        });
      },
      onContextLost: () => {
        setStatus({ kind: "failed", failure: { kind: "context-lost", detail: "webglcontextlost" } });
      },
    })
      .then((engine) => {
        if (cancelled) {
          engine.dispose();
          return;
        }
        engineRef.current = engine;
        setStatus({ kind: "ready" });
        setEngineTick((n) => n + 1);
      })
      .catch((e: unknown) => {
        console.warn("[nexus] visualiseur 3D indisponible", e);
        if (!cancelled) setStatus({ kind: "failed", failure: classifyError(e) });
      });
    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [antialias, effects, attempt]);

  /* ---------- Structure ---------- */
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || status.kind !== "ready") return;
    try {
      engine.setStructure(sdf, { fixedRadii, initialTilt: initialTilt ?? INITIAL_TILT[origin], style, labels });
      engine.setProjection(projection);
      engine.setSpin(spin && !reduceMotion);
      setPicks([]);
      setHovered(null);
    } catch (e) {
      console.warn("[nexus] structure 3D illisible", e);
      setStatus({ kind: "failed", failure: classifyError(e) });
    }
    // Les réglages d'affichage sont réappliqués par leurs propres effets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sdf, fixedRadii, initialTilt, origin, engineTick]);

  useEffect(() => {
    engineRef.current?.setStyle(style);
  }, [style, engineTick]);
  useEffect(() => {
    engineRef.current?.setLabels(labels);
  }, [labels, engineTick]);
  useEffect(() => {
    engineRef.current?.setProjection(projection);
  }, [projection, engineTick]);
  useEffect(() => {
    engineRef.current?.setSpin(spin && !reduceMotion);
  }, [spin, reduceMotion, engineTick]);

  /* ---------- Sélection et mesure ---------- */
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSelection(picks.map((p) => p.index));
    if (measurement) {
      const value = measurement.kind === "distance" ? `${fmtNumber(measurement.value, 3)} Å` : `${fmtNumber(measurement.value, 1)}°`;
      engine.setMeasurement({ points: measurement.atoms.map((a) => ({ x: a.x, y: a.y, z: a.z })), label: value });
    } else engine.setMeasurement(null);
  }, [picks, measurement, engineTick]);

  /* ---------- Plein écran ---------- */
  useEffect(() => {
    const onChange = () => {
      const active = Boolean(document.fullscreenElement && shellRef.current && document.fullscreenElement === shellRef.current);
      setFullscreen(active);
      requestAnimationFrame(() => engineRef.current?.resize());
      window.setTimeout(() => engineRef.current?.resize(), 60);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = shellRef.current;
    if (!el) return;
    if (typeof el.requestFullscreen === "function" && typeof document.exitFullscreen === "function") {
      try {
        if (document.fullscreenElement === el) await document.exitFullscreen();
        else await el.requestFullscreen();
        return;
      } catch {
        /* repli ci-dessous (API refusée) */
      }
    }
    // Repli sans API Fullscreen (ex. iOS) : panneau fixe plein cadre.
    setFullscreen((f) => {
      requestAnimationFrame(() => engineRef.current?.resize());
      window.setTimeout(() => engineRef.current?.resize(), 60);
      return !f;
    });
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  /* ---------- Export PNG ---------- */
  const exportPng = useCallback(() => {
    const engine = engineRef.current;
    const host = hostRef.current;
    if (!engine || !host) return;
    try {
      const dataUrl = engine.pngDataUrl();
      if (!dataUrl) {
        toast.push(d.status.error, "error");
        return;
      }
      const img = new Image();
      img.onerror = () => toast.push(d.status.error, "error");
      img.onload = () => {
        if (img.naturalWidth === 0 || img.naturalHeight === 0) {
          toast.push(d.status.error, "error");
          return;
        }
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d");
        if (!ctx) {
          toast.push(d.status.error, "error");
          return;
        }
        const g = ctx.createRadialGradient(c.width * 0.5, c.height * 0.42, 10, c.width * 0.5, c.height * 0.5, Math.max(c.width, c.height) * 0.75);
        g.addColorStop(0, "#132544");
        g.addColorStop(1, "#04060d");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = "rgba(223,241,255,0.75)";
        ctx.font = `${Math.max(12, Math.round(c.width / 60))}px Rajdhani, sans-serif`;
        ctx.fillText(`${moleculeName} — NEXUS LAB · 3Dmol.js · ${originLabel(origin, t)}`, 14, c.height - 14);
        // Ancre attachée au document : indispensable pour que le téléchargement se
        // déclenche réellement sur Safari/iOS.
        const a = document.createElement("a");
        a.href = c.toDataURL("image/png");
        a.download = `nexus-lab-${moleculeId}-3d.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.push(d.actions.export + " : PNG", "ok");
      };
      img.src = dataUrl;
    } catch (e) {
      console.warn("[nexus] export PNG impossible", e);
      toast.push(d.status.error, "error");
    }
  }, [d, moleculeId, moleculeName, origin, t, toast]);

  /* ---------- Clavier ---------- */
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    const step = e.shiftKey ? 18 : 12;
    let handled = true;
    switch (e.key) {
      case "ArrowLeft":
        if (e.shiftKey) engine.translate(-step, 0);
        else engine.rotate(-step, "y");
        break;
      case "ArrowRight":
        if (e.shiftKey) engine.translate(step, 0);
        else engine.rotate(step, "y");
        break;
      case "ArrowUp":
        if (e.shiftKey) engine.translate(0, -step);
        else engine.rotate(-step, "x");
        break;
      case "ArrowDown":
        if (e.shiftKey) engine.translate(0, step);
        else engine.rotate(step, "x");
        break;
      case "+":
      case "=":
        engine.zoom(1.2);
        break;
      case "-":
      case "_":
        engine.zoom(1 / 1.2);
        break;
      case "r":
      case "R":
        engine.resetView(!reduceMotion);
        break;
      case "l":
      case "L":
        setLabels((v) => !v);
        break;
      case "s":
      case "S":
        setSpin((v) => !v);
        break;
      default:
        handled = false;
    }
    if (handled) e.preventDefault();
  };

  const hoveredName = hovered ? (elementRepository.bySymbol(hovered.symbol)?.nameFr ?? hovered.symbol) : null;
  const failed = status.kind === "failed" ? status : null;

  if (failed) {
    const f = failed.failure;
    const message =
      f.kind === "webgl" ? d.molecules.noWebGL : f.kind === "load" ? t.failedLoad : f.kind === "context-lost" ? t.contextLost : `${t.failedRuntime} ${d.molecules.webglError}`;
    return (
      <div className="stack" data-testid="viewer3d-fallback">
        {fallback}
        <Notice kind="warn">
          <p style={{ margin: 0 }}>
            {message} {t.fallbackShown}
          </p>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn--sm" onClick={() => setAttempt((n) => n + 1)}>
              <Icon name="refresh" size={15} /> {t.retry}
            </button>
            {f.kind === "load" && (
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => window.location.reload()}>
                {t.reload}
              </button>
            )}
          </div>
          {f.detail ? (
            <details style={{ marginTop: 8 }}>
              <summary className="small mut">{t.technicalDetail}</summary>
              <code className="small">{f.detail}</code>
            </details>
          ) : null}
        </Notice>
      </div>
    );
  }

  return (
    <div className={`v3d ${fullscreen ? "v3d--fullscreen" : ""}`} ref={shellRef}>
      <div className="v3d__stage">
        <div
          ref={hostRef}
          className="v3d__host"
          role="application"
          tabIndex={0}
          aria-label={`${d.actions.view3d} — ${moleculeName}. ${t.helpKeys}`}
          aria-busy={status.kind === "booting"}
          onKeyDown={onKeyDown}
        />
        <div className="v3d__hud v3d__hud--top">
          <div className="v3d__badges">
            <Badge tone="cy">{t.engine}</Badge>
            <Badge tone={origin === "pubchem-conformer" ? "am" : "ok"} title={originTitleText ?? originLabel(origin, t)}>
              {originBadgeText ?? originShortLabel(origin, t)}
            </Badge>
          </div>
          <div className="v3d__actions">
            <button type="button" className="v3d__iconbtn" onClick={exportPng} title={t.exportPng} aria-label={t.exportPng} disabled={status.kind !== "ready"}>
              <Icon name="camera" size={18} />
            </button>
            <button type="button" className="v3d__iconbtn" onClick={() => setHelpOpen((v) => !v)} title={t.help} aria-label={t.help} aria-expanded={helpOpen}>
              <Icon name="help" size={18} />
            </button>
            <button type="button" className="v3d__iconbtn" onClick={() => void toggleFullscreen()} title={fullscreen ? t.exitFullscreen : t.fullscreen} aria-label={fullscreen ? t.exitFullscreen : t.fullscreen} aria-pressed={fullscreen}>
              <Icon name={fullscreen ? "compress" : "expand"} size={18} />
            </button>
          </div>
        </div>
        <div className="v3d__hud v3d__hud--bottom">
          <div className="v3d__info" aria-live="polite">
            {hovered ? (
              <>
                <span className="v3d__swatch" style={{ background: elementColor(hovered.symbol) }} aria-hidden="true" />
                <strong>{hovered.symbol}</strong> · {hoveredName} · {t.atom} {hovered.index}
              </>
            ) : (
              <span className="mut">{coarsePointer ? t.tapHint : t.hoverHint}</span>
            )}
          </div>
          {picks.length > 0 && (
            <div className="v3d__measure">
              <Icon name="ruler" size={15} />
              {measurement ? (
                <span>
                  {measurement.kind === "distance" ? t.distance : t.angle} {measurement.atoms.map((a) => `${a.symbol}${a.index}`).join("–")} ={" "}
                  <strong>{measurement.kind === "distance" ? `${fmtNumber(measurement.value, 3)} Å` : `${fmtNumber(measurement.value, 1)}°`}</strong>
                </span>
              ) : (
                <span>{t.selectionCount(picks.length)}</span>
              )}
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setPicks([])} aria-label={t.clearMeasure}>
                <Icon name="x" size={14} /> {t.clearMeasure}
              </button>
            </div>
          )}
        </div>
        {helpOpen && (
          <div className="v3d__help" role="dialog" aria-label={t.help}>
            <p style={{ margin: 0 }}>{t.helpKeys}</p>
            <p style={{ margin: "8px 0 0" }}>{t.measureHint}</p>
            <p className="mut small" style={{ margin: "8px 0 0" }}>
              {effects ? t.qualityOn : t.qualityOff}
            </p>
            <button type="button" className="btn btn--sm" style={{ marginTop: 10 }} onClick={() => setHelpOpen(false)}>
              {d.actions.close}
            </button>
          </div>
        )}
        {status.kind === "booting" && (
          <div className="v3d__overlay">
            <Loading label={t.loading} />
          </div>
        )}
      </div>

      <div className="v3d__bar">
        <div className="seg" role="group" aria-label={d.molecules.style}>
          {(["stick", "sphere", "line"] as const).map((s) => (
            <button key={s} type="button" className={`seg__btn ${style === s ? "seg__btn--on" : ""}`} aria-pressed={style === s} onClick={() => void update({ moleculeStyle: s })}>
              {s === "stick" ? d.molecules.styleStick : s === "sphere" ? d.molecules.styleSphere : d.molecules.styleLine}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn--sm" aria-pressed={labels} onClick={() => setLabels((v) => !v)}>
            <Icon name="tag" size={15} /> {d.molecules.labels}
          </button>
          <button type="button" className="btn btn--sm" aria-pressed={spin} onClick={() => setSpin((v) => !v)} disabled={reduceMotion} title={reduceMotion ? d.settings.reduceMotion : undefined}>
            <Icon name={spin ? "pause" : "play"} size={15} /> {t.spin}
          </button>
          <button
            type="button"
            className="btn btn--sm"
            aria-pressed={projection === "orthographic"}
            onClick={() => setProjection((p) => (p === "perspective" ? "orthographic" : "perspective"))}
            title={`${t.projection} : ${projection === "perspective" ? t.perspective : t.orthographic}`}
          >
            <Icon name="cube" size={15} /> {t.orthographic}
          </button>
          <button type="button" className="btn btn--sm" onClick={() => engineRef.current?.resetView(!reduceMotion)}>
            <Icon name="target" size={15} /> {d.molecules.resetView}
          </button>
        </div>
      </div>

      {symbols.length > 0 && (
        <ul className="v3d__legend" aria-label={t.legend}>
          {symbols.map((s) => (
            <li key={s}>
              <span className="v3d__swatch" style={{ background: elementColor(s) }} aria-hidden="true" />
              <strong>{s}</strong> <span className="mut">{elementRepository.bySymbol(s)?.nameFr ?? ""}</span>
              {parsed.ok ? <span className="mut"> ×{parsed.value.elementCounts[s]}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function originLabel(origin: Structure3dOrigin, t: { originPubchem: string; originDiatomic: string; originLattice: string }): string {
  if (origin === "nexus-diatomic-from-measured-re") return t.originDiatomic;
  if (origin === "nexus-unit-cell-from-measured-lattice") return t.originLattice;
  return t.originPubchem;
}

/** Libellé court pour le bandeau du visualiseur (le libellé complet est en infobulle et sous la vue). */
function originShortLabel(origin: Structure3dOrigin, t: { originShortPubchem: string; originShortDiatomic: string; originShortLattice: string }): string {
  if (origin === "nexus-diatomic-from-measured-re") return t.originShortDiatomic;
  if (origin === "nexus-unit-cell-from-measured-lattice") return t.originShortLattice;
  return t.originShortPubchem;
}
