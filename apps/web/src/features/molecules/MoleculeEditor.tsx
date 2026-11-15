import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { elementColor, parseSdf, serializeSdfV2000, type SdfMolecule } from "@nexus-lab/chemistry";
import { Icon } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";

export type EditorTool = "atom" | "bond" | "select" | "charge+" | "charge-" | "erase";
export type BondOrder = 1 | 2 | 3 | 4;

export interface EditorAtom {
  id: number;
  symbol: string;
  x: number;
  y: number;
  charge: number;
}

export interface EditorBond {
  a: number;
  b: number;
  order: BondOrder;
}

export interface EditorGraph {
  title: string;
  atoms: EditorAtom[];
  bonds: EditorBond[];
}

export const QUICK_ELEMENTS = ["C", "N", "O", "H", "S", "P", "F", "Cl", "Br", "I"] as const;

const VIEW_W = 560;
const VIEW_H = 380;
const DEFAULT_BOND_LEN = 1.5;

export function sdfMoleculeToEditorGraph(mol: SdfMolecule): EditorGraph {
  const atoms: EditorAtom[] = mol.atoms.map((a) => ({
    id: a.index,
    symbol: a.symbol,
    x: a.x,
    y: a.y,
    charge: a.charge,
  }));
  const bonds: EditorBond[] = mol.bonds
    .filter((b) => [1, 2, 3, 4].includes(b.order))
    .map((b) => ({ a: b.a, b: b.b, order: b.order as BondOrder }));
  return { title: mol.title || "Molécule", atoms, bonds };
}

export function editorGraphToMolV2000(graph: EditorGraph): string {
  const idToIdx = new Map<number, number>();
  graph.atoms.forEach((a, i) => idToIdx.set(a.id, i + 1));
  return serializeSdfV2000({
    title: graph.title || "NEXUS-STUDIO",
    dimension: "2D",
    atoms: graph.atoms.map((a) => ({ symbol: a.symbol, x: a.x, y: a.y, z: 0, charge: a.charge })),
    bonds: graph.bonds
      .map((b) => {
        const idxA = idToIdx.get(b.a);
        const idxB = idToIdx.get(b.b);
        return idxA && idxB ? { a: idxA, b: idxB, order: b.order } : null;
      })
      .filter((b): b is { a: number; b: number; order: BondOrder } => b !== null),
  });
}

function nextAtomId(atoms: readonly EditorAtom[]): number {
  let max = 0;
  for (const a of atoms) if (a.id > max) max = a.id;
  return max + 1;
}

function clampCharge(q: number): number {
  return Math.max(-3, Math.min(3, q));
}

function computeAutoCamera(atoms: readonly EditorAtom[]): { cx: number; cy: number; scale: number } {
  if (atoms.length === 0) return { cx: 0, cy: 0, scale: 52 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const a of atoms) {
    minX = Math.min(minX, a.x);
    maxX = Math.max(maxX, a.x);
    minY = Math.min(minY, a.y);
    maxY = Math.max(maxY, a.y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const spanX = Math.max(maxX - minX, 2.5);
  const spanY = Math.max(maxY - minY, 2.0);
  const scale = Math.max(26, Math.min(64, Math.min((VIEW_W - 110) / spanX, (VIEW_H - 95) / spanY)));
  return { cx, cy, scale };
}

/** Choisit une position libre à 1,5 Å autour d'un atome existant (angle le plus dégagé). */
function nextNeighborCoords(atom: EditorAtom, graph: EditorGraph): { x: number; y: number } {
  const neighbors = graph.bonds
    .filter((b) => b.a === atom.id || b.b === atom.id)
    .map((b) => {
      const otherId = b.a === atom.id ? b.b : b.a;
      return graph.atoms.find((a) => a.id === otherId);
    })
    .filter((a): a is EditorAtom => Boolean(a));

  if (neighbors.length === 0) {
    const rad = (30 * Math.PI) / 180;
    return { x: atom.x + DEFAULT_BOND_LEN * Math.cos(rad), y: atom.y + DEFAULT_BOND_LEN * Math.sin(rad) };
  }
  if (neighbors.length === 1) {
    const nb = neighbors[0]!;
    const inAngle = Math.atan2(atom.y - nb.y, atom.x - nb.x);
    const candA = inAngle + Math.PI / 3;
    const candB = inAngle - Math.PI / 3;
    const pick = Math.abs(Math.sin(candA)) < Math.abs(Math.sin(candB)) ? candA : candB;
    return { x: atom.x + DEFAULT_BOND_LEN * Math.cos(pick), y: atom.y + DEFAULT_BOND_LEN * Math.sin(pick) };
  }
  // Plusieurs voisins : prendre la bissectrice de l'angle le plus grand
  const angles = neighbors.map((n) => Math.atan2(n.y - atom.y, n.x - atom.x)).sort((a, b) => a - b);
  let bestAngle = 0;
  let bestGap = -1;
  for (let i = 0; i < angles.length; i++) {
    const a1 = angles[i]!;
    const a2 = i + 1 < angles.length ? angles[i + 1]! : angles[0]! + Math.PI * 2;
    const gap = a2 - a1;
    if (gap > bestGap) {
      bestGap = gap;
      bestAngle = a1 + gap / 2;
    }
  }
  return { x: atom.x + DEFAULT_BOND_LEN * Math.cos(bestAngle), y: atom.y + DEFAULT_BOND_LEN * Math.sin(bestAngle) };
}

function pointSegmentDistSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

export interface MoleculeEditorProps {
  graph: EditorGraph;
  onChange: (next: EditorGraph) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onClean2d?: () => void;
  cleaning2d?: boolean;
  recenterSignal?: number;
}

export function MoleculeEditor({
  graph,
  onChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onClean2d,
  cleaning2d = false,
  recenterSignal = 0,
}: MoleculeEditorProps) {
  const d = useDict();
  const s = d.molecules.studio;
  const allElements = useMemo(() => elementRepository.all(), []);

  const [tool, setTool] = useState<EditorTool>("atom");
  const [activeElement, setActiveElement] = useState<string>("C");
  const [bondOrder, setBondOrder] = useState<BondOrder>(1);
  const [selectedAtomId, setSelectedAtomId] = useState<number | null>(null);
  const [bondStartAtomId, setBondStartAtomId] = useState<number | null>(null);
  const [camera, setCamera] = useState(() => computeAutoCamera(graph.atoms));

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{
    kind: "move-atom" | "draw-bond";
    atomId: number;
    startScreenX: number;
    startScreenY: number;
    curWorldX: number;
    curWorldY: number;
    moved: boolean;
    baseGraph: EditorGraph;
  } | null>(null);
  const [previewDrag, setPreviewDrag] = useState<{ fromId: number; x: number; y: number } | null>(null);

  useEffect(() => {
    setCamera(computeAutoCamera(graph.atoms));
    setSelectedAtomId(null);
    setBondStartAtomId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenterSignal]);

  const toScreen = useCallback(
    (wx: number, wy: number) => ({
      sx: VIEW_W / 2 + (wx - camera.cx) * camera.scale,
      sy: VIEW_H / 2 - (wy - camera.cy) * camera.scale,
    }),
    [camera],
  );

  const toWorld = useCallback(
    (sx: number, sy: number) => ({
      wx: camera.cx + (sx - VIEW_W / 2) / camera.scale,
      wy: camera.cy - (sy - VIEW_H / 2) / camera.scale,
    }),
    [camera],
  );

  const pointerSvgCoords = (e: PointerEvent<SVGSVGElement>): { sx: number; sy: number } => {
    const svg = svgRef.current;
    if (!svg) return { sx: VIEW_W / 2, sy: VIEW_H / 2 };
    const rect = svg.getBoundingClientRect();
    const w = rect.width || VIEW_W;
    const h = rect.height || VIEW_H;
    return {
      sx: ((e.clientX - rect.left) / w) * VIEW_W,
      sy: ((e.clientY - rect.top) / h) * VIEW_H,
    };
  };

  const hitAtom = useCallback(
    (sx: number, sy: number): EditorAtom | null => {
      let best: EditorAtom | null = null;
      let bestD2 = 22 * 22;
      for (const a of graph.atoms) {
        const p = toScreen(a.x, a.y);
        const d2 = (p.sx - sx) ** 2 + (p.sy - sy) ** 2;
        if (d2 <= bestD2) {
          bestD2 = d2;
          best = a;
        }
      }
      return best;
    },
    [graph.atoms, toScreen],
  );

  const hitBond = useCallback(
    (sx: number, sy: number): EditorBond | null => {
      const atomMap = new Map(graph.atoms.map((a) => [a.id, a]));
      let best: EditorBond | null = null;
      let bestD2 = 14 * 14;
      for (const b of graph.bonds) {
        const a1 = atomMap.get(b.a);
        const a2 = atomMap.get(b.b);
        if (!a1 || !a2) continue;
        const p1 = toScreen(a1.x, a1.y);
        const p2 = toScreen(a2.x, a2.y);
        const d2 = pointSegmentDistSq(sx, sy, p1.sx, p1.sy, p2.sx, p2.sy);
        if (d2 <= bestD2) {
          bestD2 = d2;
          best = b;
        }
      }
      return best;
    },
    [graph.atoms, graph.bonds, toScreen],
  );

  const upsertBond = useCallback(
    (base: EditorGraph, idA: number, idB: number, order: BondOrder, cycleIfSame = false): EditorGraph => {
      if (idA === idB) return base;
      const existingIdx = base.bonds.findIndex((b) => (b.a === idA && b.b === idB) || (b.a === idB && b.b === idA));
      if (existingIdx >= 0) {
        const cur = base.bonds[existingIdx]!;
        const nextOrder: BondOrder = cycleIfSame && cur.order === order ? (((cur.order % 3) + 1) as BondOrder) : order;
        const bonds = base.bonds.map((b, i) => (i === existingIdx ? { ...b, order: nextOrder } : b));
        return { ...base, bonds };
      }
      return { ...base, bonds: [...base.bonds, { a: idA, b: idB, order }] };
    },
    [],
  );

  const deleteAtomById = useCallback(
    (id: number) => {
      onChange({
        ...graph,
        atoms: graph.atoms.filter((a) => a.id !== id),
        bonds: graph.bonds.filter((b) => b.a !== id && b.b !== id),
      });
      if (selectedAtomId === id) setSelectedAtomId(null);
      if (bondStartAtomId === id) setBondStartAtomId(null);
    },
    [bondStartAtomId, graph, onChange, selectedAtomId],
  );

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const { sx, sy } = pointerSvgCoords(e);
    const { wx, wy } = toWorld(sx, sy);
    const atom = hitAtom(sx, sy);
    const bond = atom ? null : hitBond(sx, sy);

    if (tool === "erase") {
      if (atom) {
        deleteAtomById(atom.id);
      } else if (bond) {
        onChange({ ...graph, bonds: graph.bonds.filter((b) => b !== bond) });
      }
      return;
    }

    if (tool === "charge+" || tool === "charge-") {
      if (atom) {
        const delta = tool === "charge+" ? 1 : -1;
        onChange({
          ...graph,
          atoms: graph.atoms.map((a) => (a.id === atom.id ? { ...a, charge: clampCharge(a.charge + delta) } : a)),
        });
        setSelectedAtomId(atom.id);
      }
      return;
    }

    if (tool === "select") {
      if (atom) {
        setSelectedAtomId(atom.id);
        svgRef.current?.setPointerCapture?.(e.pointerId);
        dragRef.current = {
          kind: "move-atom",
          atomId: atom.id,
          startScreenX: sx,
          startScreenY: sy,
          curWorldX: atom.x,
          curWorldY: atom.y,
          moved: false,
          baseGraph: graph,
        };
      } else {
        setSelectedAtomId(null);
      }
      return;
    }

    if (tool === "bond") {
      if (atom) {
        setSelectedAtomId(atom.id);
        svgRef.current?.setPointerCapture?.(e.pointerId);
        dragRef.current = {
          kind: "draw-bond",
          atomId: atom.id,
          startScreenX: sx,
          startScreenY: sy,
          curWorldX: wx,
          curWorldY: wy,
          moved: false,
          baseGraph: graph,
        };
        setPreviewDrag({ fromId: atom.id, x: atom.x, y: atom.y });
      } else if (bond) {
        const nextOrder = ((bond.order % 3) + 1) as BondOrder;
        onChange({
          ...graph,
          bonds: graph.bonds.map((b) => (b === bond ? { ...b, order: nextOrder } : b)),
        });
      } else {
        setBondStartAtomId(null);
      }
      return;
    }

    // tool === "atom"
    if (atom) {
      setSelectedAtomId(atom.id);
      svgRef.current?.setPointerCapture?.(e.pointerId);
      dragRef.current = {
        kind: "draw-bond",
        atomId: atom.id,
        startScreenX: sx,
        startScreenY: sy,
        curWorldX: wx,
        curWorldY: wy,
        moved: false,
        baseGraph: graph,
      };
      setPreviewDrag({ fromId: atom.id, x: atom.x, y: atom.y });
    } else if (bond) {
      const nextOrder = ((bond.order % 3) + 1) as BondOrder;
      onChange({
        ...graph,
        bonds: graph.bonds.map((b) => (b === bond ? { ...b, order: nextOrder } : b)),
      });
    } else {
      const id = nextAtomId(graph.atoms);
      onChange({
        ...graph,
        atoms: [...graph.atoms, { id, symbol: activeElement, x: wx, y: wy, charge: 0 }],
      });
      setSelectedAtomId(id);
    }
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { sx, sy } = pointerSvgCoords(e);
    const { wx, wy } = toWorld(sx, sy);
    if (Math.hypot(sx - drag.startScreenX, sy - drag.startScreenY) > 7) {
      drag.moved = true;
    }
    drag.curWorldX = wx;
    drag.curWorldY = wy;
    if (drag.kind === "move-atom" && drag.moved) {
      onChange({
        ...drag.baseGraph,
        atoms: drag.baseGraph.atoms.map((a) => (a.id === drag.atomId ? { ...a, x: wx, y: wy } : a)),
      });
    } else if (drag.kind === "draw-bond" && drag.moved) {
      setPreviewDrag({ fromId: drag.atomId, x: wx, y: wy });
    }
  };

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setPreviewDrag(null);
    svgRef.current?.releasePointerCapture?.(e.pointerId);

    const { sx, sy } = pointerSvgCoords(e);
    const targetAtom = hitAtom(sx, sy);

    if (drag.kind === "move-atom") {
      return;
    }

    // drag.kind === "draw-bond"
    const sourceAtom = graph.atoms.find((a) => a.id === drag.atomId);
    if (!sourceAtom) return;

    if (drag.moved) {
      if (targetAtom && targetAtom.id !== sourceAtom.id) {
        onChange(upsertBond(graph, sourceAtom.id, targetAtom.id, tool === "bond" ? bondOrder : 1, false));
        setBondStartAtomId(null);
      } else {
        const dx = drag.curWorldX - sourceAtom.x;
        const dy = drag.curWorldY - sourceAtom.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = sourceAtom.x + (dx / len) * DEFAULT_BOND_LEN;
        const ny = sourceAtom.y + (dy / len) * DEFAULT_BOND_LEN;
        const newId = nextAtomId(graph.atoms);
        const sym = tool === "bond" ? "C" : activeElement;
        onChange({
          ...graph,
          atoms: [...graph.atoms, { id: newId, symbol: sym, x: nx, y: ny, charge: 0 }],
          bonds: [...graph.bonds, { a: sourceAtom.id, b: newId, order: tool === "bond" ? bondOrder : 1 }],
        });
        setSelectedAtomId(newId);
        setBondStartAtomId(null);
      }
      return;
    }

    // Simple clic / tap sans glisser :
    if (tool === "bond") {
      if (bondStartAtomId === null) {
        setBondStartAtomId(sourceAtom.id);
      } else if (bondStartAtomId === sourceAtom.id) {
        setBondStartAtomId(null);
      } else {
        onChange(upsertBond(graph, bondStartAtomId, sourceAtom.id, bondOrder, true));
        setBondStartAtomId(null);
      }
      return;
    }

    // Mode Atome + clic sur un atome existant :
    if (sourceAtom.symbol !== activeElement) {
      onChange({
        ...graph,
        atoms: graph.atoms.map((a) => (a.id === sourceAtom.id ? { ...a, symbol: activeElement } : a)),
      });
    } else {
      const pos = nextNeighborCoords(sourceAtom, graph);
      const newId = nextAtomId(graph.atoms);
      onChange({
        ...graph,
        atoms: [...graph.atoms, { id: newId, symbol: activeElement, x: pos.x, y: pos.y, charge: 0 }],
        bonds: [...graph.bonds, { a: sourceAtom.id, b: newId, order: 1 }],
      });
      setSelectedAtomId(newId);
    }
  };

  const onCanvasKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if ((e.key === "Delete" || e.key === "Backspace") && selectedAtomId !== null) {
      e.preventDefault();
      deleteAtomById(selectedAtomId);
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) onRedo();
      else onUndo();
    }
  };

  const atomById = useMemo(() => new Map(graph.atoms.map((a) => [a.id, a])), [graph.atoms]);
  const selectedAtom = selectedAtomId !== null ? atomById.get(selectedAtomId) ?? null : null;

  const bondCountByAtom = useMemo(() => {
    const map = new Map<number, number>();
    for (const b of graph.bonds) {
      map.set(b.a, (map.get(b.a) ?? 0) + 1);
      map.set(b.b, (map.get(b.b) ?? 0) + 1);
    }
    return map;
  }, [graph.bonds]);

  return (
    <div className="stack">
      <div className="studio-toolbar" role="toolbar" aria-label={s.tabEditor}>
        <div className="seg">
          {(
            [
              ["atom", s.tools.atom],
              ["bond", s.tools.bond],
              ["select", s.tools.select],
              ["charge+", s.tools.chargePlus],
              ["charge-", s.tools.chargeMinus],
              ["erase", s.tools.erase],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`seg__btn ${tool === id ? "seg__btn--on" : ""}`}
              aria-pressed={tool === id}
              onClick={() => {
                setTool(id);
                setBondStartAtomId(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn--sm" onClick={onUndo} disabled={!canUndo} title={s.undo}>
            <Icon name="chevron-left" size={15} /> {s.undo}
          </button>
          <button type="button" className="btn btn--sm" onClick={onRedo} disabled={!canRedo} title={s.redo}>
            {s.redo} <Icon name="chevron-right" size={15} />
          </button>
          {onClean2d && (
            <button type="button" className="btn btn--sm" onClick={onClean2d} disabled={cleaning2d || graph.atoms.length === 0}>
              <Icon name="refresh" size={15} /> {s.clean2d}
            </button>
          )}
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setCamera(computeAutoCamera(graph.atoms))} disabled={graph.atoms.length === 0}>
            <Icon name="target" size={15} /> {s.recenter}
          </button>
          <button
            type="button"
            className="btn btn--sm btn--danger"
            onClick={() => {
              onChange({ title: graph.title, atoms: [], bonds: [] });
              setSelectedAtomId(null);
              setBondStartAtomId(null);
            }}
            disabled={graph.atoms.length === 0}
          >
            <Icon name="trash" size={15} /> {s.clear}
          </button>
        </div>
      </div>

      {tool === "bond" ? (
        <div className="studio-palette" aria-label={s.tools.bond}>
          <span className="small mut">{s.tools.bond} :</span>
          <div className="seg">
            {([1, 2, 3, 4] as const).map((ord) => (
              <button
                key={ord}
                type="button"
                className={`seg__btn ${bondOrder === ord ? "seg__btn--on" : ""}`}
                aria-pressed={bondOrder === ord}
                onClick={() => setBondOrder(ord)}
              >
                {s.bondOrders[ord]}
              </button>
            ))}
          </div>
          {bondStartAtomId !== null && <Badge tone="cy">Atome #{bondStartAtomId} sélectionné — touchez le 2ᵉ atome</Badge>}
        </div>
      ) : (
        <div className="studio-palette" aria-label={s.tools.atom}>
          {QUICK_ELEMENTS.map((sym) => (
            <button
              key={sym}
              type="button"
              className={`studio-elem ${activeElement === sym ? "studio-elem--on" : ""}`}
              aria-pressed={activeElement === sym}
              style={{ color: elementColor(sym) }}
              onClick={() => {
                setActiveElement(sym);
                if (tool !== "atom") setTool("atom");
              }}
            >
              {sym}
            </button>
          ))}
          <label className="sr-only" htmlFor="studio-other-elem">
            {s.otherElement}
          </label>
          <select
            id="studio-other-elem"
            className="select"
            style={{ width: "auto", minWidth: 140 }}
            value={QUICK_ELEMENTS.includes(activeElement as (typeof QUICK_ELEMENTS)[number]) ? "" : activeElement}
            onChange={(e) => {
              if (!e.target.value) return;
              setActiveElement(e.target.value);
              setTool("atom");
            }}
          >
            <option value="">{s.otherElement}</option>
            {allElements.map((el) => (
              <option key={el.symbol} value={el.symbol}>
                {el.symbol} — {el.nameFr} ({el.atomicNumber})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="studio-canvas-wrap">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className={`studio-canvas ${tool === "select" ? "studio-canvas--select" : ""}`}
          role="application"
          tabIndex={0}
          aria-label={s.tabEditor}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onKeyDown={onCanvasKeyDown}
        >
          <g stroke="rgba(167, 198, 255, 0.06)" strokeWidth={1}>
            {Array.from({ length: 10 }, (_, i) => (
              <line key={`v-${i}`} x1={(i + 1) * 52} y1={0} x2={(i + 1) * 52} y2={VIEW_H} />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <line key={`h-${i}`} x1={0} y1={(i + 1) * 52} x2={VIEW_W} y2={(i + 1) * 52} />
            ))}
          </g>

          <g stroke="var(--tx)" strokeWidth={2.2} strokeLinecap="round">
            {graph.bonds.map((b, idx) => {
              const a1 = atomById.get(b.a);
              const a2 = atomById.get(b.b);
              if (!a1 || !a2) return null;
              const p1 = toScreen(a1.x, a1.y);
              const p2 = toScreen(a2.x, a2.y);
              const dx = p2.sx - p1.sx;
              const dy = p2.sy - p1.sy;
              const len = Math.hypot(dx, dy) || 1;
              const nx = (-dy / len) * 3.8;
              const ny = (dx / len) * 3.8;
              if (b.order === 2) {
                return (
                  <g key={`${b.a}-${b.b}-${idx}`}>
                    <line x1={p1.sx + nx} y1={p1.sy + ny} x2={p2.sx + nx} y2={p2.sy + ny} />
                    <line x1={p1.sx - nx} y1={p1.sy - ny} x2={p2.sx - nx} y2={p2.sy - ny} />
                  </g>
                );
              }
              if (b.order === 3) {
                return (
                  <g key={`${b.a}-${b.b}-${idx}`}>
                    <line x1={p1.sx} y1={p1.sy} x2={p2.sx} y2={p2.sy} />
                    <line x1={p1.sx + nx * 1.5} y1={p1.sy + ny * 1.5} x2={p2.sx + nx * 1.5} y2={p2.sy + ny * 1.5} />
                    <line x1={p1.sx - nx * 1.5} y1={p1.sy - ny * 1.5} x2={p2.sx - nx * 1.5} y2={p2.sy - ny * 1.5} />
                  </g>
                );
              }
              if (b.order === 4) {
                return (
                  <g key={`${b.a}-${b.b}-${idx}`}>
                    <line x1={p1.sx} y1={p1.sy} x2={p2.sx} y2={p2.sy} />
                    <line x1={p1.sx + nx * 1.8} y1={p1.sy + ny * 1.8} x2={p2.sx + nx * 1.8} y2={p2.sy + ny * 1.8} strokeDasharray="4 3" opacity={0.8} />
                  </g>
                );
              }
              return <line key={`${b.a}-${b.b}-${idx}`} x1={p1.sx} y1={p1.sy} x2={p2.sx} y2={p2.sy} />;
            })}

            {previewDrag &&
              (() => {
                const from = atomById.get(previewDrag.fromId);
                if (!from) return null;
                const p1 = toScreen(from.x, from.y);
                const p2 = toScreen(previewDrag.x, previewDrag.y);
                return <line x1={p1.sx} y1={p1.sy} x2={p2.sx} y2={p2.sy} stroke="var(--cy)" strokeDasharray="5 4" />;
              })()}
          </g>

          <g fontFamily="var(--fm)" fontWeight={700} fontSize={15} textAnchor="middle">
            {graph.atoms.map((a) => {
              const p = toScreen(a.x, a.y);
              const isSelected = a.id === selectedAtomId || a.id === bondStartAtomId;
              const degree = bondCountByAtom.get(a.id) ?? 0;
              const hideCarbon = a.symbol === "C" && a.charge === 0 && degree >= 2 && !isSelected;
              const color = elementColor(a.symbol);
              const ch = a.charge !== 0 ? (Math.abs(a.charge) > 1 ? `${Math.abs(a.charge)}` : "") + (a.charge > 0 ? "+" : "−") : "";

              return (
                <g key={a.id}>
                  {isSelected && <circle cx={p.sx} cy={p.sy} r={16} fill="rgba(53, 224, 255, 0.16)" stroke="var(--cy)" strokeWidth={1.6} />}
                  {!hideCarbon ? (
                    <>
                      <circle cx={p.sx} cy={p.sy} r={12} fill="var(--bg2)" />
                      <text x={p.sx} y={p.sy + 5} fill={color}>
                        {a.symbol}
                        {ch ? (
                          <tspan dy={-7} fontSize={10}>
                            {ch}
                          </tspan>
                        ) : null}
                      </text>
                    </>
                  ) : (
                    <circle cx={p.sx} cy={p.sy} r={3.5} fill={color} opacity={0.75} />
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {selectedAtom && (
        <div className="studio-inspector">
          <Badge tone="cy">
            Atome sélectionné : {selectedAtom.symbol} #{selectedAtom.id}
          </Badge>
          <span>
            Charge : <strong>{selectedAtom.charge > 0 ? `+${selectedAtom.charge}` : selectedAtom.charge}</strong>
          </span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() =>
              onChange({
                ...graph,
                atoms: graph.atoms.map((a) => (a.id === selectedAtom.id ? { ...a, charge: clampCharge(a.charge - 1) } : a)),
              })
            }
          >
            Charge −
          </button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() =>
              onChange({
                ...graph,
                atoms: graph.atoms.map((a) => (a.id === selectedAtom.id ? { ...a, charge: clampCharge(a.charge + 1) } : a)),
              })
            }
          >
            Charge +
          </button>
          <button type="button" className="btn btn--sm btn--danger" onClick={() => deleteAtomById(selectedAtom.id)}>
            <Icon name="trash" size={14} /> {d.actions.remove}
          </button>
        </div>
      )}

      <p className="mut small" style={{ margin: 0 }}>
        {s.editorHint}
      </p>
    </div>
  );
}

/** Convertit un texte V2000 (ex. depuis un modèle de départ) en graphe d'éditeur. */
export function molV2000ToEditorGraph(molText: string, title = "Molécule"): EditorGraph | null {
  const parsed = parseSdf(molText);
  if (!parsed.ok) return null;
  const g = sdfMoleculeToEditorGraph(parsed.value);
  return { ...g, title };
}
