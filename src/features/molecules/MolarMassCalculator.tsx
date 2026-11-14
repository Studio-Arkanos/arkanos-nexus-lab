import { useMemo, useState } from "react";
import { Badge, Formula, Notice, Panel } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";
import { atomCount } from "@/scientific/formula";
import { molarMass, MASS_MODEL_VERSION } from "@/scientific/mass";

/**
 * Calculateur de masse molaire — outil local réellement fonctionnel.
 * Statut des résultats : « Calculé » (modèle mass-v1, convention d'arrondi documentée).
 */
export function MolarMassCalculator() {
  const d = useDict();
  const [input, setInput] = useState("");
  const result = useMemo(() => (input.trim() ? molarMass(input, elementRepository.symbolMap()) : null), [input]);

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
        <div className="stack" style={{ marginTop: 12 }}>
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
                </tr>
              </thead>
              <tbody>
                {result.value.contributions.map((c) => (
                  <tr key={c.symbol} className="mono">
                    <td>{c.symbol}</td>
                    <td>{c.count}</td>
                    <td>{fmtNumber(c.atomicWeight, 4)}</td>
                    <td>{fmtNumber(c.subtotal, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mut small" style={{ margin: 0 }}>
            Modèle {MASS_MODEL_VERSION} : somme des masses atomiques conventionnelles (PubChem/IUPAC), arrondi à 3 décimales. Les parenthèses, crochets et hydrates sont pris en charge ; les charges doivent être séparées (« SO4 2- »).
          </p>
        </div>
      )}
    </Panel>
  );
}
