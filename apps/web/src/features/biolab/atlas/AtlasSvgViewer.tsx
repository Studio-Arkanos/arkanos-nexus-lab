/**
 * Visionneuse SVG de l'atlas : zoom, déplacement, réinitialisation.
 *
 * Implémentation volontairement sans dépendance : le SVG est inséré après `sanitizeSvg`, puis
 * transformé par une matrice CSS (`translate` + `scale`). Pas de canvas, pas de WebGL, pas de
 * bibliothèque de zoom — donc aucun contexte graphique à libérer, et un coût nul pour un PC modeste.
 *
 * Le déplacement se fait à la souris **et** au doigt (Pointer Events, largement supportés par
 * Chromium 109) ; le zoom clavier passe par les boutons, qui restent la seule voie accessible
 * fiable au clavier.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sanitizeSvg } from "./atlasCatalog";
import type { AtlasResource } from "./atlasCatalog";
import { Icon } from "@/components/Icon";
import { useDict } from "@/i18n";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

export function AtlasSvgViewer({
  resource,
  raw,
  onReset,
}: {
  resource: AtlasResource;
  raw: string;
  onReset?: () => void;
}) {
  const d = useDict();
  const s = d.biolab.atlas.viewer;
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Le nettoyage est refait à chaque rendu du contenu : c'est peu coûteux (quelques dizaines de Ko)
  // et cela garantit qu'aucun chemin de code ne peut insérer le SVG brut.
  const sanitized = useMemo(() => sanitizeSvg(raw), [raw]);

  const reset = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    onReset?.();
  }, [onReset]);

  useEffect(() => {
    reset();
  }, [resource.id, reset]);

  function clampZoom(next: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // `setPointerCapture` n'existe pas partout : on ne l'appelle que s'il est présent.
    if (typeof e.currentTarget.setPointerCapture === "function") {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset({ x: drag.ox + (e.clientX - drag.x), y: drag.oy + (e.clientY - drag.y) });
  }

  function endDrag() {
    dragRef.current = null;
    setDragging(false);
  }

  return (
    <div className="atlas-viewer">
      <div className="atlas-viewer__toolbar">
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => setZoom((z) => clampZoom(z - 0.25))}
          aria-label={s.zoomOut}
          disabled={zoom <= MIN_ZOOM}
        >
          −
        </button>
        <span className="mono small" style={{ minWidth: 48, textAlign: "center" }}>
          {Math.round(zoom * 100)} %
        </span>
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => setZoom((z) => clampZoom(z + 0.25))}
          aria-label={s.zoomIn}
          disabled={zoom >= MAX_ZOOM}
        >
          +
        </button>
        <button type="button" className="btn btn--sm" onClick={reset}>
          <Icon name="refresh" size={14} /> {s.reset}
        </button>
        <span className="small mut" style={{ marginLeft: "auto" }}>
          {s.dragHint}
        </span>
      </div>

      <div
        className={`atlas-viewer__stage ${dragging ? "atlas-viewer__stage--dragging" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        role="img"
        aria-label={`${resource.title} — ${s.ariaHint}`}
      >
        <div
          className="atlas-viewer__content"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
          // Contenu nettoyé juste au-dessus : la seule insertion HTML du module, et jamais du brut.
          dangerouslySetInnerHTML={{ __html: sanitized.svg }}
        />
      </div>

      {sanitized.removed > 0 && (
        <p className="small mut" style={{ margin: "6px 0 0" }}>
          {s.sanitizedNote.replace("{n}", String(sanitized.removed))}
        </p>
      )}
    </div>
  );
}
