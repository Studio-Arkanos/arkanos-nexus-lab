/**
 * Atelier de synthèse : assemblage d'atomes, calcul de la formule, des masses, des familles
 * et schéma animé. L'analyse est déléguée au moteur (`buildMolecule`, `moleculeSchematic`) ;
 * l'interface n'invente aucune propriété.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, Prop, StatusBadge, downloadText } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";
import {
  buildMolecule,
  hillFormula,
  moleculeMolFile,
  moleculeSchematic,
  type LabMoleculeDraft,
  type MiniStructure,
} from "@nexus-lab/wetlab-engine";
import { AtomChip } from "./LabBench";
import { MoleculeSchematic } from "./MoleculeSchematic";

const ATOMIC_WEIGHTS: Record<string, number> = {};
const KNOWN_SYMBOLS: string[] = [];
for (const el of elementRepository.all()) {
  KNOWN_SYMBOLS.push(el.symbol);
  if (typeof el.atomicWeight === "number") ATOMIC_WEIGHTS[el.symbol] = el.atomicWeight;
}

const TOTAL_ATOM_LIMIT = 1200;

const STARTERS: Array<{ id: string; labelFr: string; atoms: Record<string, number> }> = [
  { id: "water", labelFr: "Eau (H₂O)", atoms: { H: 2, O: 1 } },
  { id: "ethanol", labelFr: "Éthanol (C₂H₆O)", atoms: { C: 2, H: 6, O: 1 } },
  { id: "acetic", labelFr: "Acide acétique (C₂H₄O₂)", atoms: { C: 2, H: 4, O: 2 } },
  { id: "benzene", labelFr: "Benzène (C₆H₆)", atoms: { C: 6, H: 6 } },
  { id: "glucose", labelFr: "Glucose (C₆H₁₂O₆)", atoms: { C: 6, H: 12, O: 6 } },
  { id: "glycine", labelFr: "Glycine (C₂H₅NO₂)", atoms: { C: 2, H: 5, N: 1, O: 2 } },
  { id: "caffeine", labelFr: "Caféine (C₈H₁₀N₄O₂)", atoms: { C: 8, H: 10, N: 4, O: 2 } },
];

interface Props {
  onMoleculeChange: (atoms: Record<string, number>) => void;
  onSaveReport: (draft: LabMoleculeDraft) => void;
}

export function LabMoleculeBuilder({ onMoleculeChange, onSaveReport }: Props) {
  const d = useDict();
  const t = d.lab.builder;
  const [atoms, setAtoms] = useState<Record<string, number>>({ C: 2, H: 6, O: 1 });
  const [symbol, setSymbol] = useState("C");
  const [name, setName] = useState("");

  const totalAtoms = useMemo(() => Object.values(atoms).reduce((s, n) => s + n, 0), [atoms]);

  const draft = useMemo(
    () =>
      buildMolecule({
        atoms,
        atomicWeights: ATOMIC_WEIGHTS,
        knownSymbols: KNOWN_SYMBOLS,
        ...(name ? { nameHint: name } : {}),
      }),
    [atoms, name],
  );

  const structure = useMemo(() => moleculeSchematic(draft.composition, draft.families[0]?.familyId), [draft]);

  function commit(next: Record<string, number>) {
    const cleaned: Record<string, number> = {};
    let total = 0;
    for (const [s, n] of Object.entries(next)) {
      const v = Math.max(0, Math.min(99, Math.round(n)));
      if (v === 0) continue;
      if (total + v > TOTAL_ATOM_LIMIT) break;
      cleaned[s] = v;
      total += v;
    }
    setAtoms(cleaned);
    onMoleculeChange(cleaned);
  }

  function addAtom() {
    commit({ ...atoms, [symbol]: (atoms[symbol] ?? 0) + 1 });
  }

  function removeAtom(s: string) {
    const next = { ...atoms };
    const v = (next[s] ?? 0) - 1;
    if (v <= 0) delete next[s];
    else next[s] = v;
    commit(next);
  }

  const elements = elementRepository.all();

  return (
    <div className="lab-layout">
      <div className="stack">
        <Panel title={t.atomPicker} action={<Badge tone="cy">{elements.length}</Badge>}>
          <div className="field">
            <label htmlFor="lab-atom-symbol">Élément</label>
            <select id="lab-atom-symbol" className="select" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
              {elements.map((el) => (
                <option key={el.symbol} value={el.symbol}>
                  {el.symbol} — {el.nameFr} ({el.atomicNumber})
                  {typeof el.atomicWeight === "number" ? ` · ${el.atomicWeight} g/mol` : " · masse indisponible"}
                </option>
              ))}
            </select>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn--primary" onClick={addAtom}>
              <Icon name="plus" size={15} /> {t.addAtom}
            </button>
            <button type="button" className="btn" onClick={() => commit({})}>
              <Icon name="trash" size={15} /> {t.clear}
            </button>
          </div>
          <p className="small mut" style={{ marginTop: 8, marginBottom: 0 }}>
            {t.maxAtoms} — {t.totalAtoms} : <strong className="mono">{totalAtoms}</strong>
          </p>
        </Panel>

        <Panel title={t.composition}>
          {Object.keys(atoms).length === 0 ? (
            <p className="small mut" style={{ margin: 0 }}>
              {t.empty}
            </p>
          ) : (
            <ul className="lab-atom-list" data-testid="lab-atom-list">
              {Object.entries(atoms).map(([s, n]) => (
                <li key={s}>
                  <AtomChip symbol={s} count={n} />
                  <span className="mono small">
                    {n} × {(ATOMIC_WEIGHTS[s] ?? 0).toFixed(3)}
                  </span>
                  <button type="button" className="btn btn--icon btn--sm" aria-label={`${t.removeAtom} ${s}`} onClick={() => removeAtom(s)}>
                    <Icon name="x" size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="lab-compound-name">{t.nameLabel}</label>
            <input
              id="lab-compound-name"
              className="input"
              value={name}
              placeholder={draft.proposedNameFr === "—" ? t.namePlaceholder : draft.proposedNameFr}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <Badge tone="vio">{t.code} : {draft.compoundCode}</Badge>
          </div>
        </Panel>

        <Panel title="Modèles prêts à explorer">
          <div className="lab-starters">
            {STARTERS.map((s) => (
              <button
                key={s.id}
                type="button"
                className="lab-starter-btn"
                onClick={() => {
                  setAtoms(s.atoms);
                  setName("");
                  onMoleculeChange(s.atoms);
                }}
              >
                {s.labelFr}
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <div className="stack">
        <Panel
          title={t.title}
          notch
          action={
            <div className="row">
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => onSaveReport(draft)}
                disabled={Object.keys(draft.composition).length === 0}
              >
                <Icon name="download" size={14} /> {t.savedToJournal}
              </button>
              {draft.formula && (
                <>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() =>
                      downloadText(
                        `${draft.compoundCode}.mol`,
                        moleculeMolFile(structure as MiniStructure, draft),
                        "chemical/x-mdl-molfile",
                      )
                    }
                  >
                    <Icon name="download" size={14} /> MOL (V2000)
                  </button>
                  <Link className="btn btn--sm" to={`/molecules/atelier?atoms=${encodeURIComponent(draft.formula)}`}>
                    <Icon name="molecule" size={14} /> {t.saveAsMolecule}
                  </Link>
                </>
              )}
            </div>
          }
        >
          <p className="small mut">{t.lead}</p>

          <div className="lab-molecule-card">
            <div className="lab-molecule-card__formula">
              <span className="kicker">{t.formula}</span>
              <FormulaDisplay formula={draft.formula || "—"} />
              <span className="mut small">{draft.proposedNameFr}</span>
            </div>
            <div className="lab-molecule-card__mass">
              <span className="kicker">{t.molarMass}</span>
              <strong className="mono">
                {draft.molarMassGPerMol === null ? d.status.noData : `${fmtNumber(draft.molarMassGPerMol, 3)} g/mol`}
              </strong>
              <StatusBadge status={draft.molarMassGPerMol === null ? "unknown" : "computed"} />
            </div>
          </div>

          {draft.warningsFr.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <Notice kind="warn">
                <strong>{t.warnings}</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {draft.warningsFr.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Notice>
            </div>
          )}

          <div className="grid-2" style={{ marginTop: 12 }}>
            <div>
              <h4 className="kicker">{t.families}</h4>
              {draft.families.length === 0 ? (
                <p className="small mut">{t.noFamily}</p>
              ) : (
                <ul className="lab-family-list">
                  {draft.families.map((f) => (
                    <li key={f.familyId}>
                      <span className="lab-family-dot" style={{ background: f.color }} />
                      <div>
                        <strong>{f.nameFr}</strong>
                        <div className="small mut">{f.reasonFr}</div>
                        <div className="small mono">{f.functionalGroups.join(" · ")}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h4 className="kicker">{t.properties}</h4>
              <div className="stack" style={{ gap: 4 }}>
                {draft.properties.map((p) => (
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

          <div style={{ marginTop: 12 }}>
            <h4 className="kicker">{t.schematic}</h4>
            {Object.keys(draft.composition).length === 0 ? (
              <p className="small mut">{t.empty}</p>
            ) : (
              <>
                <MoleculeSchematic structure={structure} labelFr={`Schéma de ${draft.formula}`} />
                <p className="small mut" style={{ margin: 0 }}>
                  {t.schematicNote}
                </p>
              </>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/** Affichage d'une formule brute avec indices (sans dépendance i18n pour rester testable isolément). */
function FormulaDisplay({ formula }: { formula: string }) {
  const segments = formula.match(/[A-Z][a-z]?|\d+/g) ?? [formula];
  return (
    <span className="formula lab-molecule-card__formula-value" aria-label={formula}>
      {segments.map((seg, i) =>
        /^\d+$/.test(seg) ? <sub key={i}>{seg}</sub> : <span key={i}>{seg}</span>,
      )}
    </span>
  );
}

export { hillFormula };
