import { useEffect, useMemo, useState } from "react";
import {
  CURATED_REACTIONS,
  REACTION_CATEGORY_LABELS,
  type BalancedSpecies,
  type CuratedReaction,
  type EquationBalanceInput,
  type EquationBalanceOutput,
  type ReactionCategory,
} from "@nexus-lab/reaction-engine";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import { Badge, CopyButton, Formula, Notice, Panel, useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import { EQUATION_BALANCER_ID, engineRegistry } from "@/scientific/engines/registry";
import { labReportsStore } from "@/storage/labReports";

function SpeciesSpan({ s }: { s: BalancedSpecies }) {
  return (
    <span className="inline-flex" style={{ alignItems: "baseline", gap: 4 }}>
      {s.coefficient > 1 && <span className="rxn-coeff">{s.coefficient}</span>}
      <Formula value={s.rawFormula} />
      {s.state && <span className="mut small">({s.state})</span>}
    </span>
  );
}

export function ReactionEngineTab() {
  const d = useDict();
  const s = d.simulations.reactions;
  const toast = useToast();

  const [equation, setEquation] = useState("MnO4^- + Fe^2+ + H+ -> Mn^2+ + Fe^3+ + H2O");
  const [categoryFilter, setCategoryFilter] = useState<ReactionCategory | "all">("all");
  const [extentMol, setExtentMol] = useState("1");
  const [result, setResult] = useState<EquationBalanceOutput | null>(null);
  const [meta, setMeta] = useState<CalculationMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [sessionHistory, setSessionHistory] = useState<Array<{ input: string; balanced: string }>>([]);

  async function runBalance(eq: string) {
    setRunning(true);
    setError(null);
    const engine = engineRegistry.get<EquationBalanceInput, EquationBalanceOutput>(EQUATION_BALANCER_ID);
    if (!engine) {
      setError("Moteur equation-balancer indisponible.");
      setRunning(false);
      return;
    }
    const res = await engine.run({ equation: eq });
    setMeta(res.metadata);
    if (res.ok) {
      setResult(res.value);
      setSessionHistory((prev) => {
        const entry = { input: eq.trim(), balanced: res.value.balancedEquation };
        const filtered = prev.filter((item) => item.balanced !== entry.balanced);
        return [entry, ...filtered].slice(0, 6);
      });
    } else {
      setResult(null);
      setError(res.error);
    }
    setRunning(false);
  }

  useEffect(() => {
    void runBalance("MnO4^- + Fe^2+ + H+ -> Mn^2+ + Fe^3+ + H2O");
  }, []);

  const filteredCatalog = useMemo(() => {
    if (categoryFilter === "all") return CURATED_REACTIONS;
    return CURATED_REACTIONS.filter((r) => r.category === categoryFilter);
  }, [categoryFilter]);

  const matchedCurated: CuratedReaction | null = useMemo(() => {
    if (!result?.curatedMatchId) return null;
    return CURATED_REACTIONS.find((r) => r.id === result.curatedMatchId) ?? null;
  }, [result]);

  const parsedExtent = useMemo(() => {
    const n = Number(extentMol.replace(",", "."));
    return Number.isFinite(n) && n > 0 && n <= 1000 ? n : 1;
  }, [extentMol]);

  async function handleSaveReport() {
    if (!result || !meta) return;
    const saved = await labReportsStore.save({
      kind: "reaction",
      title: `Équation : ${result.balancedEquation}`,
      summary: matchedCurated
        ? `${matchedCurated.titleFr} (${REACTION_CATEGORY_LABELS[matchedCurated.category]})`
        : "Équation équilibrée mathématiquement (conservation atomes et charges)",
      observations: result.steps.join("\n"),
      engineId: meta.engine,
      engineVersion: meta.engineVersion,
    });
    if (saved) toast.push(s.savedReport, "ok");
    else toast.push(d.status.error, "error");
  }

  return (
    <div className="stack">
      <Notice kind="warn">{s.distinctionNotice}</Notice>

      <Panel title={s.balancerTitle} notch>
        <form
          className="rxn-form"
          onSubmit={(e) => {
            e.preventDefault();
            void runBalance(equation);
          }}
        >
          <label className="sr-only" htmlFor="rxn-eq-input">
            {s.inputLabel}
          </label>
          <input
            id="rxn-eq-input"
            className="input rxn-input"
            value={equation}
            onChange={(e) => setEquation(e.target.value)}
            placeholder={s.inputPlaceholder}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn btn--primary" disabled={running}>
            <Icon name="check" size={16} /> {running ? d.status.loading : s.balanceAction}
          </button>
        </form>
        <p className="mut small" style={{ marginTop: 8, marginBottom: 0 }}>
          {s.syntaxHint}
        </p>

        {error && (
          <div style={{ marginTop: 12 }}>
            <Notice kind="error">{error}</Notice>
          </div>
        )}

        {result && (
          <div className="stack" style={{ marginTop: 14 }}>
            <div className="rxn-result-eq" data-testid="balanced-equation">
              <div className="rxn-eq-line">
                {result.reactants.map((r, i) => (
                  <span key={`r-${r.formula}-${r.state ?? i}`} className="inline-flex" style={{ alignItems: "baseline", gap: 6 }}>
                    {i > 0 && <span className="mut">+</span>}
                    <SpeciesSpan s={r} />
                  </span>
                ))}
                <span className="rxn-arrow">{result.arrow === "->" ? "→" : result.arrow === "<->" ? "⇌" : "="}</span>
                {result.products.map((p, i) => (
                  <span key={`p-${p.formula}-${p.state ?? i}`} className="inline-flex" style={{ alignItems: "baseline", gap: 6 }}>
                    {i > 0 && <span className="mut">+</span>}
                    <SpeciesSpan s={p} />
                  </span>
                ))}
              </div>
              <div className="row">
                <Badge tone={result.classification === "curated_reference" ? "cy" : "am"}>
                  {result.classification === "curated_reference" ? s.badgeCurated : s.badgeMathOnly}
                </Badge>
                <Badge tone="">{s.badgeThermoNotEvaluated}</Badge>
                <CopyButton text={result.balancedEquation} label={result.balancedEquation} />
              </div>
            </div>

            {matchedCurated && (
              <Panel title={`${matchedCurated.titleFr} — ${REACTION_CATEGORY_LABELS[matchedCurated.category]}`}>
                <p style={{ marginTop: 0 }}>{matchedCurated.descriptionFr}</p>
                <p className="small">
                  <strong>{s.pedagogicalLabel} :</strong> {matchedCurated.pedagogicalNote}
                </p>
                <p className="small mut" style={{ marginBottom: 0 }}>
                  <strong>{s.limitsLabel} :</strong> {matchedCurated.limitsNote} ({matchedCurated.sourceLabel})
                </p>
              </Panel>
            )}

            <div className="grid-2">
              <Panel title={s.conservationTitle}>
                <table className="rxn-table">
                  <thead>
                    <tr>
                      <th>{s.colEntity}</th>
                      <th>{s.colReactants}</th>
                      <th>{s.colProducts}</th>
                      <th>{s.colStatus}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.conservation.map((row) => (
                      <tr key={row.target}>
                        <td className="mono">{row.target}</td>
                        <td className="mono">{row.reactantsTotal}</td>
                        <td className="mono">{row.productsTotal}</td>
                        <td>
                          <Badge tone={row.conserved ? "ok" : "mg"}>{row.conserved ? s.conservedYes : s.conservedNo}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {result.reactantMassTotalPerMolReaction !== null && (
                  <p className="small mut" style={{ marginTop: 10, marginBottom: 0 }}>
                    {s.stoichMassSummary} :{" "}
                    <span className="mono">
                      {result.reactantMassTotalPerMolReaction.toFixed(3)} g/mol ={" "}
                      {(result.productMassTotalPerMolReaction ?? 0).toFixed(3)} g/mol
                    </span>
                  </p>
                )}
              </Panel>

              <Panel title={s.stepsTitle}>
                <ol style={{ margin: 0, paddingLeft: 18 }} className="small">
                  {result.steps.map((st) => (
                    <li key={st} style={{ marginBottom: 6 }}>
                      {st}
                    </li>
                  ))}
                </ol>
              </Panel>
            </div>

            <Panel
              title={s.stoichCalcTitle}
              action={
                <div className="row">
                  <label htmlFor="rxn-extent" className="small mut">
                    ξ (mol)
                  </label>
                  <input
                    id="rxn-extent"
                    className="input"
                    style={{ width: 92, padding: "4px 8px" }}
                    value={extentMol}
                    onChange={(e) => setExtentMol(e.target.value)}
                    inputMode="decimal"
                  />
                </div>
              }
            >
              <table className="rxn-table">
                <thead>
                  <tr>
                    <th>{s.colSide}</th>
                    <th>{s.colSpecies}</th>
                    <th>{s.colCoeff}</th>
                    <th>n (mol)</th>
                    <th>M (g/mol)</th>
                    <th>m théorique (g)</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...result.reactants.map((sp) => ({ side: s.sideReactant, sp })),
                    ...result.products.map((sp) => ({ side: s.sideProduct, sp })),
                  ].map(({ side, sp }, idx) => {
                    const nMol = sp.coefficient * parsedExtent;
                    const massG = sp.molarMassGPerMol !== null ? nMol * sp.molarMassGPerMol : null;
                    return (
                      <tr key={`${side}-${sp.formula}-${idx}`}>
                        <td>{side}</td>
                        <td>
                          <Formula value={sp.rawFormula} />
                        </td>
                        <td className="mono">{sp.coefficient}</td>
                        <td className="mono">{nMol.toFixed(3)}</td>
                        <td className="mono">{sp.molarMassGPerMol !== null ? sp.molarMassGPerMol.toFixed(3) : "—"}</td>
                        <td className="mono">{massG !== null ? massG.toFixed(3) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="row between" style={{ marginTop: 10 }}>
                <span className="mut small">{s.stoichCalcDisclaimer}</span>
                <button type="button" className="btn btn--sm" onClick={() => void handleSaveReport()}>
                  <Icon name="folder" size={15} /> {s.saveReportAction}
                </button>
              </div>
            </Panel>
          </div>
        )}

        {meta && (
          <div style={{ marginTop: 12 }}>
            <CalculationMeta meta={meta} />
          </div>
        )}
      </Panel>

      <Panel
        title={s.catalogTitle}
        action={
          <select
            className="select"
            aria-label={s.filterCategory}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ReactionCategory | "all")}
          >
            <option value="all">{d.molecules.all}</option>
            {Object.entries(REACTION_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        }
      >
        <div className="rxn-examples">
          {filteredCatalog.map((rxn) => (
            <button
              key={rxn.id}
              type="button"
              className="rxn-example-btn"
              onClick={() => {
                setEquation(rxn.unbalancedEquation);
                void runBalance(rxn.unbalancedEquation);
              }}
            >
              <div className="row between">
                <strong className="small">{rxn.titleFr}</strong>
                <Badge tone={rxn.physicalTransformation ? "vio" : "cy"}>{REACTION_CATEGORY_LABELS[rxn.category]}</Badge>
              </div>
              <div className="mono small" style={{ color: "var(--cy)" }}>
                {rxn.unbalancedEquation}
              </div>
            </button>
          ))}
        </div>
      </Panel>

      {sessionHistory.length > 0 && (
        <Panel title={s.sessionHistoryTitle}>
          <div className="chips">
            {sessionHistory.map((h) => (
              <button
                key={h.balanced}
                type="button"
                className="chip"
                onClick={() => {
                  setEquation(h.input);
                  void runBalance(h.input);
                }}
              >
                {h.balanced}
              </button>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
