import { useEffect, useState } from "react";
import type { EngineResult } from "@nexus-lab/simulation-contracts";
import { Badge, Formula, Notice, Panel } from "@/components/ui";
import { CalculationMeta } from "@/components/CalculationMeta";
import { fmtNumber, useDict } from "@/i18n";
import { atomCount } from "@/scientific/formula";
import type { MolarMassResult } from "@/scientific/mass";
import { engineRegistry, MASS_ENGINE_ID } from "@/scientific/engines/registry";
import type { MassEngineInput } from "@/scientific/engines/massEngine";

/**
 * Calculateur de masse molaire — outil local réellement fonctionnel.
 * Passe par le moteur « nexus-mass » (contrat ScientificEngine) : chaque résultat
 * est accompagné de ses métadonnées (méthode, hypothèses, limites, avertissements).
 */
export function MolarMassCalculator() {
  const d = useDict();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<EngineResult<MolarMassResult> | null>(null);

  useEffect(() => {
    const formula = input.trim();
    if (!formula) {
      setResult(null);
      return;
    }
    const engine = engineRegistry.get<MassEngineInput, MolarMassResult>(MASS_ENGINE_ID);
    if (!engine) return;
    let cancelled = false;
    const t = setTimeout(() => {
      void engine.run({ formula }).then((r) => {
        if (!cancelled) setResult(r);
      });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [input]);

  return (
    <Panel title="Masse molaire d'une formule brute" action={<Badge tone="am">{d.provenance.computedResult}</Badge>}>
      <div className="field">
        <label htmlFor="mm-input">Formule brute (ex. H2O, Ca(OH)2, CuSO4·5H2O, SO4 2-)</label>
        <input id="mm-input" className="input mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder="C6H12O6" autoComplete="off" spellCheck={false} />
      </div>
      {result && !result.ok && (
        <div style={{ marginTop: 10 }}>
          <Notice kind={result.unsupported ? "warn" : "error"}>{result.error}</Notice>
        </div>
      )}
      {result && result.ok && (
        <div className="stack" style={{ marginTop: 12 }} aria-live="polite">
          <div className="row between">
            <div>
              <Formula value={input.replace(/\s+/g, " ").trim()} className="mono" />{" "}
              <span className="mut small">· {atomCount(result.value.counts)} atomes</span>
            </div>
            <div style={{ fontFamily: "var(--ft)", fontSize: 22, color: "var(--cy)" }}>
              {fmtNumber(result.value.value, 3)} <span className="mut" style={{ fontSize: 13 }}>g/mol</span>
            </div>
          </div>
          <div className="scroll-x">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Élément</th>
                  <th scope="col">n</th>
                  <th scope="col">M (u)</th>
                  <th scope="col">n × M</th>
                  <th scope="col">% massique</th>
                </tr>
              </thead>
              <tbody>
                {result.value.contributions.map((c) => (
                  <tr key={c.symbol} className="mono">
                    <td>{c.symbol}</td>
                    <td>{c.count}</td>
                    <td>{fmtNumber(c.atomicWeight, 4)}</td>
                    <td>{fmtNumber(c.subtotal, 4)}</td>
                    <td>{fmtNumber(c.massPercent, 2)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <CalculationMeta meta={result.metadata} />
        </div>
      )}
    </Panel>
  );
}
