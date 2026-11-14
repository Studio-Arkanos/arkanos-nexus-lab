import { useEffect, useRef, useState } from "react";
import type { GLViewer } from "3dmol";
import { Icon } from "@/components/Icon";
import { Badge, Loading, Notice } from "@/components/ui";
import { useDict } from "@/i18n";
import { detectWebGL } from "@/services/network";
import { usePreferences } from "@/app/PreferencesContext";
import { PROFILE_EFFECTS } from "@/services/capabilities";

export type MolStyle = "stick" | "sphere" | "line";

/**
 * Visualiseur 3D basé sur 3Dmol.js (chargé à la demande, ~540 Ko minifié).
 * - Détection WebGL avant chargement ; repli 2D géré par le parent via `onUnavailable`.
 * - Rotation/zoom/déplacement natifs 3Dmol ; les gestes tactiles sont capturés
 *   uniquement dans la zone du visualiseur (touch-action: none).
 */
export function Viewer3D({ sdf, onUnavailable }: { sdf: string; onUnavailable: (reason: "webgl" | "error") => void }) {
  const d = useDict();
  const { prefs, update, profile } = usePreferences();
  const antialias = PROFILE_EFFECTS[profile].antialias3d;
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<GLViewer | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [labels, setLabels] = useState(false);
  const style = prefs.moleculeStyle;

  useEffect(() => {
    let cancelled = false;
    if (!detectWebGL()) {
      onUnavailable("webgl");
      setState("error");
      return;
    }
    (async () => {
      try {
        const mod = await import("3dmol");
        const $3Dmol = (mod as unknown as { default?: typeof mod }).default ?? mod;
        if (cancelled || !hostRef.current) return;
        const viewer = $3Dmol.createViewer(hostRef.current, {
          backgroundColor: "#0a101f",
          antialias,
          disableFog: true,
        });
        viewer.addModel(sdf, "sdf");
        applyStyle(viewer, style);
        viewer.zoomTo();
        viewer.render();
        viewerRef.current = viewer;
        setState("ready");
      } catch (e) {
        console.warn("[nexus] 3Dmol indisponible", e);
        if (!cancelled) {
          setState("error");
          onUnavailable("error");
        }
      }
    })();
    return () => {
      cancelled = true;
      try {
        viewerRef.current?.clear();
      } catch {
        /* ignore */
      }
      viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sdf, antialias]);

  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    applyStyle(v, style);
    v.removeAllLabels();
    if (labels) {
      v.addPropertyLabels("elem", {}, { fontSize: 12, fontColor: "#dff1ff", showBackground: false, alignment: "center" } as never);
    }
    v.render();
  }, [style, labels, state]);

  useEffect(() => {
    const onResize = () => {
      viewerRef.current?.resize();
      viewerRef.current?.render();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <div className="stack">
      <div className="viewer3d-wrap">
        <div ref={hostRef} className="viewer3d" aria-label={d.actions.view3d} role="img" />
        {state === "loading" && (
          <div className="viewer3d__overlay">
            <Loading label={`${d.status.loading} 3Dmol.js`} />
          </div>
        )}
      </div>
      {state === "ready" && (
        <div className="row between">
          <div className="seg" role="group" aria-label={d.molecules.style}>
            {(["stick", "sphere", "line"] as const).map((s) => (
              <button key={s} type="button" className={`seg__btn ${style === s ? "seg__btn--on" : ""}`} aria-pressed={style === s} onClick={() => void update({ moleculeStyle: s })}>
                {s === "stick" ? d.molecules.styleStick : s === "sphere" ? d.molecules.styleSphere : d.molecules.styleLine}
              </button>
            ))}
          </div>
          <div className="row">
            <button type="button" className="btn btn--sm" aria-pressed={labels} onClick={() => setLabels((l) => !l)}>
              {d.molecules.labels}
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                viewerRef.current?.zoomTo();
                viewerRef.current?.render();
              }}
            >
              <Icon name="refresh" size={15} /> {d.molecules.resetView}
            </button>
            <Badge tone="cy">3Dmol.js</Badge>
          </div>
        </div>
      )}
      {state === "error" && <Notice kind="warn">{d.molecules.webglError}</Notice>}
    </div>
  );
}

function applyStyle(viewer: GLViewer, style: MolStyle) {
  if (style === "sphere") viewer.setStyle({}, { sphere: { scale: 1 } });
  else if (style === "line") viewer.setStyle({}, { line: { linewidth: 2 } });
  else viewer.setStyle({}, { stick: { radius: 0.18 }, sphere: { scale: 0.26 } });
}
