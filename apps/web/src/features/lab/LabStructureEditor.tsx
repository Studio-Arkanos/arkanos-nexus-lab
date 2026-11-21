/**
 * Éditeur de structure **connectée** : on pose des atomes, on trace des liaisons (simples,
 * doubles, triples) et on obtient une molécule réellement décrite (formule recalculée par valence,
 * groupes fonctionnels détectés par motifs topologiques, RDBE, cycles).
 *
 * Le composant ne calcule rien lui-même : toute l'analyse vient du moteur (`analyzeStructure`).
 * Il ne propose que des identités chimiques publiques : aucune posologie, aucune indication.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { elementColor } from "@nexus-lab/chemistry";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, Prop, StatusBadge, downloadText, useToast } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";
import {
  GRAPH_ATOM_LIMIT,
  STRUCTURE_TEMPLATES,
  USUAL_VALENCE,
  analyzeStructure,
  cloneGraph,
  graphComposition,
  graphFormula,
  nextAtomId,
  normalizeGraph,
  structureToMolfile,
  type LabAtomInGraph,
  type LabBondInGraph,
  type LabMoleculeDraft,
  type LabStructureGraph,
} from "@nexus-lab/wetlab-engine";
import { LabCompoundEffect } from "./LabCompoundEffect";
import { MoleculeSchematic } from "./MoleculeSchematic";
import "./lab.css";

const ATOMIC_WEIGHTS: Record<string, number> = {};
const SYMBOLS: Array<{ symbol: string; nameFr: string; z: number }> = [];
for (const el of elementRepository.all()) {
  SYMBOLS.push({ symbol: el.symbol, nameFr: el.nameFr, z: el.atomicNumber });
  if (typeof el.atomicWeight === "number") ATOMIC_WEIGHTS[el.symbol] = el.atomicWeight;
}

/** Palette rapide : les atomes les plus courants en chimie organique. */
const QUICK_SYMBOLS = ["C", "N", "O", "H", "S", "P", "F", "Cl", "Br", "I"] as const;

/** Éléments pour lesquels l'hydrogène n'est pas implicite (affiché explicitement). */
const VIEW_W = 620;
const VIEW_H = 400;

type Tool = "atom" | "bond" | "erase";

interface Props {
  onMoleculeChange: (atoms: Record<string, number>) => void;
  onSaveReport: (draft: LabMoleculeDraft) => void;
}

let templateSeed = 1000;

export function LabStructureEditor({ onMoleculeChange, onSaveReport }: Props) {
  const d = useDict();
  const t = d.lab.builder;
  const toast = useToast();

  const [graph, setGraph] = useState<LabStructureGraph>(() => {
    const benzene = STRUCTURE_TEMPLATES.find((x) => x.id === "benzene");
    return benzene ? cloneGraph(benzene.graph) : { atoms: [], bonds: [] };
  });
  const [tool, setTool] = useState<Tool>("atom");
  const [symbol, setSymbol] = useState("C");
  const [order, setOrder] = useState<1 | 2 | 3>(1);
  const [bondStart, setBondStart] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [selectedAtom, setSelectedAtom] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef<SVGSVGElement>(null);

  const analysis = useMemo(() => analyzeStructure(graph, ATOMIC_WEIGHTS), [graph]);

  /** Bounding box pour cadrer automatiquement le dessin. */
  const camera = useMemo(() => {
    if (graph.atoms.length === 0) return { cx: 0, cy: 0, scale: 52 };
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const a of graph.atoms) {
      minX = Math.min(minX, a.x);
      maxX = Math.max(maxX, a.x);
      minY = Math.min(minY, a.y);
      maxY = Math.max(maxY, a.y);
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const spanX = Math.max(2.2, maxX - minX + 2);
    const spanY = Math.max(1.6, maxY - minY + 2);
    const scale = Math.min((VIEW_W - 60) / spanX, (VIEW_H - 60) / spanY) * zoom;
    return { cx, cy, scale };
  }, [graph.atoms, zoom]);

  const toScreen = useCallback(
    (x: number, y: number) => ({
      sx: VIEW_W / 2 + (x - camera.cx) * camera.scale,
      sy: VIEW_H / 2 + (y - camera.cy) * camera.scale,
    }),
    [camera],
  );

  /** Coordonnées monde à partir d'un évènement pointeur (conversion écran → modèle). */
  const toWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const px = ((clientX - rect.left) / rect.width) * VIEW_W;
      const py = ((clientY - rect.top) / rect.height) * VIEW_H;
      return {
        x: Math.round(((px - VIEW_W / 2) / camera.scale + camera.cx) * 100) / 100,
        y: Math.round(((py - VIEW_H / 2) / camera.scale + camera.cy) * 100) / 100,
      };
    },
    [camera],
  );

  const commit = useCallback(
    (next: LabStructureGraph) => {
      const { graph: cleaned, warningsFr } = normalizeGraph(next);
      setGraph(cleaned);
      onMoleculeChange(graphComposition(cleaned));
      if (warningsFr.length > 0) toast.push(warningsFr[0]!, "info");
    },
    [onMoleculeChange, toast],
  );

  /** Clic sur le fond : pose un atome ou termine une liaison. */
  function handleCanvasClick(e: React.MouseEvent<SVGSVGElement>) {
    if (tool === "erase") {
      setBondStart(null);
      return;
    }
    const { x, y } = toWorld(e.clientX, e.clientY);
    if (tool === "atom") {
      if (graph.atoms.length >= GRAPH_ATOM_LIMIT) {
        toast.push(`Limite de ${GRAPH_ATOM_LIMIT} atomes atteinte.`, "error");
        return;
      }
      const atom: LabAtomInGraph = { id: nextAtomId(graph), symbol, x, y };
      commit({ atoms: [...graph.atoms, atom], bonds: graph.bonds });
      setSelectedAtom(atom.id);
    }
  }

  function handleAtomClick(atomId: number) {
    if (tool === "erase") {
      commit({
        atoms: graph.atoms.filter((a) => a.id !== atomId),
        bonds: graph.bonds.filter((b) => b.a !== atomId && b.b !== atomId),
      });
      if (selectedAtom === atomId) setSelectedAtom(null);
      if (bondStart === atomId) setBondStart(null);
      return;
    }
    if (tool === "atom") {
      setSelectedAtom(atomId);
      return;
    }
    // Outil liaison : premier clic = départ, second clic = arrivée.
    if (bondStart === null) {
      setBondStart(atomId);
      setSelectedAtom(atomId);
      return;
    }
    if (bondStart === atomId) {
      setBondStart(null);
      return;
    }
    const exists = graph.bonds.find(
      (b) => (b.a === bondStart && b.b === atomId) || (b.a === atomId && b.b === bondStart),
    );
    const bonds = exists
      ? graph.bonds.map((b) =>
          (b.a === bondStart && b.b === atomId) || (b.a === atomId && b.b === bondStart) ? { ...b, order } : b,
        )
      : [...graph.bonds, { a: bondStart, b: atomId, order } as LabBondInGraph];
    commit({ atoms: graph.atoms, bonds });
    setBondStart(null);
  }

  function changeSelectedSymbol(nextSymbol: string) {
    if (selectedAtom === null) return;
    commit({
      atoms: graph.atoms.map((a) => (a.id === selectedAtom ? { ...a, symbol: nextSymbol } : a)),
      bonds: graph.bonds,
    });
  }

  function loadTemplate(id: string) {
    const tpl = STRUCTURE_TEMPLATES.find((x) => x.id === id);
    if (!tpl) return;
    templateSeed += 100;
    const copy = cloneGraph(tpl.graph);
    // Décale les identifiants pour rester cohérent avec le compteur global de l'éditeur.
    const shift = templateSeed;
    const shifted: LabStructureGraph = {
      atoms: copy.atoms.map((a) => ({ ...a, id: a.id + shift })),
      bonds: copy.bonds.map((b) => ({ ...b, a: b.a + shift, b: b.b + shift })),
    };
    setGraph({ atoms: shifted.atoms, bonds: shifted.bonds });
    onMoleculeChange({});
    setName("");
    setSelectedAtom(null);
    setBondStart(null);
    toast.push(`Structure « ${tpl.nameFr} » chargée (${graphFormula(shifted)}).`, "ok");
  }

  /** Construit un brouillon compatible avec l'export MOL et le journal du laboratoire. */
  const draft: LabMoleculeDraft = useMemo(
    () => ({
      composition: analysis.composition,
      formula: analysis.formula,
      molarMassGPerMol: analysis.molarMassGPerMol,
      families: analysis.groups.map((g) => ({
        familyId: g.id,
        nameFr: g.nameFr,
        color: "#35e0ff",
        reasonFr: `Motif détecté par connectivité : ${g.formulaFr} (${g.count} occurrence${g.count > 1 ? "s" : ""}).`,
        functionalGroups: [g.formulaFr],
      })),
      proposedNameFr: name.trim() || (analysis.atomsTotal === 0 ? "—" : `Composé assemblé ${analysis.formula || ""}`.trim()),
      compoundCode: `NX-${String(
        (analysis.formula.split("").reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 100000, 7) || 0),
      ).padStart(5, "0")}`,
      properties: analysis.properties,
      warningsFr: analysis.warningsFr,
    }),
    [analysis, name],
  );

  const structure = useMemo(
    () => ({
      atoms: graph.atoms.map((a) => ({ symbol: a.symbol, x: a.x, y: a.y })),
      bonds: graph.bonds.map((b) => {
        const ia = graph.atoms.findIndex((a) => a.id === b.a) + 1;
        const ib = graph.atoms.findIndex((a) => a.id === b.b) + 1;
        return { a: ia, b: ib, order: b.order };
      }),
    }),
    [graph],
  );

  const highlighted = new Set(analysis.groups.flatMap((g) => g.atomIds));

  return (
    <div className="lab-layout">
      <div className="stack">
        <Panel title="Éléments" action={<Badge tone="cy">{SYMBOLS.length}</Badge>}>
          <div className="lab-quick-atoms" role="group" aria-label="Éléments courants">
            {QUICK_SYMBOLS.map((s) => (
              <button
                key={s}
                type="button"
                className={`lab-quick-atom ${symbol === s ? "lab-quick-atom--on" : ""}`}
                aria-pressed={symbol === s}
                onClick={() => {
                  setSymbol(s);
                  setTool("atom");
                }}
              >
                <span className="lab-quick-atom__symbol" style={{ color: elementColor(s) }}>
                  {s}
                </span>
                <span className="lab-quick-atom__valence">val. {USUAL_VALENCE[s] ?? "—"}</span>
              </button>
            ))}
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="lab-atom-all">Tous les éléments (118)</label>
            <select
              id="lab-atom-all"
              className="select"
              value={symbol}
              onChange={(e) => {
                setSymbol(e.target.value);
                setTool("atom");
              }}
            >
              {SYMBOLS.map((el) => (
                <option key={el.symbol} value={el.symbol}>
                  {el.symbol} — {el.nameFr} ({el.z})
                  {ATOMIC_WEIGHTS[el.symbol] ? ` · ${ATOMIC_WEIGHTS[el.symbol]} g/mol` : " · masse indisponible"}
                </option>
              ))}
            </select>
          </div>

          <h4 className="kicker" style={{ marginTop: 12 }}>
            Outils
          </h4>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn btn--sm ${tool === "atom" ? "btn--primary" : ""}`}
              aria-pressed={tool === "atom"}
              onClick={() => setTool("atom")}
            >
              <Icon name="plus" size={14} /> Poser un atome
            </button>
            <button
              type="button"
              className={`btn btn--sm ${tool === "bond" ? "btn--primary" : ""}`}
              aria-pressed={tool === "bond"}
              onClick={() => setTool("bond")}
            >
              <Icon name="link" size={14} /> Lier deux atomes
            </button>
            <button
              type="button"
              className={`btn btn--sm ${tool === "erase" ? "btn--primary" : ""}`}
              aria-pressed={tool === "erase"}
              onClick={() => setTool("erase")}
            >
              <Icon name="trash" size={14} /> Effacer
            </button>
          </div>
          {tool === "bond" && (
            <div className="row" style={{ marginTop: 8 }}>
              {([1, 2, 3] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  className={`btn btn--sm ${order === o ? "btn--primary" : ""}`}
                  aria-pressed={order === o}
                  onClick={() => setOrder(o)}
                >
                  {o === 1 ? "Simple" : o === 2 ? "Double" : "Triple"}
                </button>
              ))}
            </div>
          )}
          <p className="small mut" style={{ marginTop: 8, marginBottom: 0 }}>
            {tool === "atom"
              ? "Cliquez sur le plan de travail pour poser un atome de l'élément choisi."
              : tool === "bond"
                ? "Cliquez un premier atome, puis un second, pour tracer la liaison."
                : "Cliquez un atome (et ses liaisons) pour le supprimer."}
          </p>
        </Panel>

        <Panel title="Charger une molécule de référence">
          <div className="lab-starters">
            {STRUCTURE_TEMPLATES.map((tpl) => (
              <button key={tpl.id} type="button" className="lab-starter-btn" onClick={() => loadTemplate(tpl.id)}>
                <span>{tpl.nameFr}</span>
                <span className="mono small mut">{tpl.formulaFr}</span>
              </button>
            ))}
          </div>
          <p className="small mut" style={{ marginBottom: 0 }}>
            Ces squelettes sont des <strong>identités chimiques publiques</strong> : le laboratoire n'affiche ni
            posologie, ni indication, ni effet pharmacologique.
          </p>
        </Panel>

        <Panel title="Atomes & liaisons">
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <Badge tone="cy">{analysis.atomsTotal} atomes</Badge>
            <Badge tone="vio">{graph.bonds.length} liaisons</Badge>
            <Badge>{analysis.rings} cycle(s)</Badge>
            <Badge tone="am">{analysis.hydrogensImplicit} H implicites</Badge>
          </div>
          {selectedAtom !== null && (
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="lab-sel-symbol">Élément de l'atome sélectionné (#{selectedAtom})</label>
              <select
                id="lab-sel-symbol"
                className="select"
                value={graph.atoms.find((a) => a.id === selectedAtom)?.symbol ?? "C"}
                onChange={(e) => changeSelectedSymbol(e.target.value)}
              >
                {QUICK_SYMBOLS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                {SYMBOLS.filter((s) => !(QUICK_SYMBOLS as readonly string[]).includes(s.symbol)).map((el) => (
                  <option key={el.symbol} value={el.symbol}>
                    {el.symbol} — {el.nameFr}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setGraph({ atoms: [], bonds: [] });
                onMoleculeChange({});
                setSelectedAtom(null);
                setBondStart(null);
              }}
            >
              <Icon name="trash" size={14} /> Vider le plan
            </button>
            <button type="button" className="btn btn--sm" onClick={() => setZoom((z) => Math.min(2.4, z * 1.2))}>
              Zoom +
            </button>
            <button type="button" className="btn btn--sm" onClick={() => setZoom((z) => Math.max(0.5, z / 1.2))}>
              Zoom −
            </button>
          </div>
        </Panel>
      </div>

      <div className="stack">
        <Panel
          title="Plan de travail moléculaire"
          notch
          action={
            <div className="row">
              {analysis.formula && (
                <>
                  <Badge tone="ok">{analysis.formula}</Badge>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      const mol = structureToMolfile(structure, draft).molfile;
                      downloadText(`${draft.compoundCode}.mol`, `${mol}\n`, "chemical/x-mdl-molfile");
                    }}
                  >
                    <Icon name="download" size={14} /> MOL (V2000)
                  </button>
                  <Link className="btn btn--sm" to={`/molecules/atelier?atoms=${encodeURIComponent(analysis.formula)}`}>
                    <Icon name="molecule" size={14} /> Studio
                  </Link>
                </>
              )}
            </div>
          }
        >
          <svg
            ref={svgRef}
            className="lab-structure"
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            role="img"
            aria-label={`Plan de travail moléculaire : ${analysis.atomsTotal} atomes, ${graph.bonds.length} liaisons`}
            onClick={handleCanvasClick}
            data-testid="lab-structure-editor"
          >
            <defs>
              <pattern id="lab-structure-grid" width="26" height="26" patternUnits="userSpaceOnUse">
                <path d="M26 0H0V26" fill="none" stroke="#1d2c45" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={VIEW_W} height={VIEW_H} fill="url(#lab-structure-grid)" />

            {graph.bonds.map((b, i) => {
              const a = graph.atoms.find((x) => x.id === b.a);
              const c = graph.atoms.find((x) => x.id === b.b);
              if (!a || !c) return null;
              const p1 = toScreen(a.x, a.y);
              const p2 = toScreen(c.x, c.y);
              const dx = p2.sx - p1.sx;
              const dy = p2.sy - p1.sy;
              const len = Math.hypot(dx, dy) || 1;
              const nx = -dy / len;
              const ny = dx / len;
              const offsets = b.order === 1 ? [0] : b.order === 2 ? [-3.5, 3.5] : [-5, 0, 5];
              return (
                <g key={`${b.a}-${b.b}-${i}`}>
                  {offsets.map((off, k) => (
                    <line
                      key={k}
                      x1={p1.sx + nx * off}
                      y1={p1.sy + ny * off}
                      x2={p2.sx + nx * off}
                      y2={p2.sy + ny * off}
                      stroke={bondStart === b.a || bondStart === b.b ? "#35e0ff" : "#9fb3d1"}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                  ))}
                </g>
              );
            })}

            {graph.atoms.map((a) => {
              const { sx, sy } = toScreen(a.x, a.y);
              const isSelected = selectedAtom === a.id;
              const isBondStart = bondStart === a.id;
              const isHighlighted = highlighted.has(a.id) && a.symbol !== "H";
              return (
                <g
                  key={a.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAtomClick(a.id);
                  }}
                  style={{ cursor: "pointer" }}
                  data-testid={`lab-structure-atom-${a.id}`}
                >
                  <circle
                    cx={sx}
                    cy={sy}
                    r={17}
                    fill={elementColor(a.symbol)}
                    fillOpacity={isSelected || isBondStart ? 0.35 : 0.16}
                    stroke={isBondStart ? "#35e0ff" : isSelected ? "#9b7bff" : isHighlighted ? "#4de39c" : elementColor(a.symbol)}
                    strokeWidth={isBondStart || isSelected ? 2.6 : 1.6}
                  />
                  <text
                    x={sx}
                    y={sy + 5}
                    textAnchor="middle"
                    fontSize={16}
                    fontWeight={600}
                    fill={elementColor(a.symbol)}
                    style={{ pointerEvents: "none", userSelect: "none" }}
                  >
                    {a.symbol}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="small mut" style={{ marginTop: 8, marginBottom: 0 }}>
            Les hydrogènes ne sont pas dessinés : ils sont comptés par valence ({analysis.hydrogensImplicit} H
            implicites). Les cercles verts signalent un atome engagé dans un groupe fonctionnel détecté.
          </p>
        </Panel>

        <Panel title="Analyse de la structure" action={<Badge tone="cy">{analysis.formula || "—"}</Badge>}>
          <div className="lab-molecule-card">
            <div className="lab-molecule-card__formula">
              <span className="kicker">{t.formula}</span>
              <strong className="mono" style={{ fontSize: "1.2em" }}>
                {analysis.formula || "—"}
              </strong>
              <span className="mut small">{draft.proposedNameFr}</span>
            </div>
            <div className="lab-molecule-card__mass">
              <span className="kicker">{t.molarMass}</span>
              <strong className="mono">
                {analysis.molarMassGPerMol === null ? d.status.noData : `${fmtNumber(analysis.molarMassGPerMol, 3)} g/mol`}
              </strong>
              <StatusBadge status={analysis.molarMassGPerMol === null ? "unknown" : "computed"} />
            </div>
          </div>

          {analysis.warningsFr.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <Notice kind="warn">
                <strong>{t.warnings}</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {analysis.warningsFr.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Notice>
            </div>
          )}

          <div className="grid-2" style={{ marginTop: 12 }}>
            <div>
              <h4 className="kicker">Groupes fonctionnels (par connectivité)</h4>
              {analysis.groups.length === 0 ? (
                <p className="small mut">{t.noFamily}</p>
              ) : (
                <ul className="lab-family-list">
                  {analysis.groups.map((g) => (
                    <li key={g.id}>
                      <span className="lab-family-dot" style={{ background: "#35e0ff" }} />
                      <div>
                        <strong>
                          {g.nameFr} <span className="mono small mut">× {g.count}</span>
                        </strong>
                        <div className="small mono">{g.formulaFr}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h4 className="kicker">{t.properties}</h4>
              <div className="stack" style={{ gap: 4 }}>
                {analysis.properties.map((p) => (
                  <Prop
                    key={p.labelFr}
                    label={p.labelFr}
                    value={typeof p.value === "number" ? fmtNumber(p.value, 3) : String(p.value)}
                    unit={p.unit}
                    status={p.status}
                    note={p.noteFr}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="lab-structure-name">{t.nameLabel}</label>
            <input
              id="lab-structure-name"
              className="input"
              value={name}
              placeholder={draft.proposedNameFr}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="row" style={{ marginTop: 10 }}>
            <Badge tone="vio">
              {t.code} : {draft.compoundCode}
            </Badge>
            <button type="button" className="btn btn--sm" onClick={() => onSaveReport(draft)} disabled={analysis.atomsTotal === 0}>
              <Icon name="download" size={14} /> {t.savedToJournal}
            </button>
          </div>

          {analysis.atomsTotal > 0 && (
            <div style={{ marginTop: 12 }}>
              <h4 className="kicker">{t.schematic}</h4>
              <MoleculeSchematic structure={structure} labelFr={`Structure ${analysis.formula}`} />
            </div>
          )}
        </Panel>

        <LabCompoundEffect
          composition={analysis.composition}
          molarMassGPerMol={analysis.molarMassGPerMol}
          functionalGroupIds={analysis.groups.map((g) => g.id)}
          aromaticRings={0}
          nameFr={draft.proposedNameFr}
        />
      </div>
    </div>
  );
}
