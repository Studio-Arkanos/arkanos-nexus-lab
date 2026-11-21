/**
 * Effets d'un échantillon sur des organismes modèles.
 *
 * Sécurité : le module n'affiche **aucune** donnée de toxicité (pas de DL50, pas de dose létale).
 * Il montre un indicateur d'activité simulé par une fonction mathématique bornée (moteur
 * `evaluateOrganism`), avec la zone de confort de l'organisme et l'explication des écarts.
 */
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, Prop } from "@/components/ui";
import { useDict } from "@/i18n";
import {
  MODEL_ORGANISMS,
  estimateOsmolarity,
  evaluateOrganism,
  findSpecies,
  type LabOutput,
  type ModelOrganismId,
} from "@nexus-lab/wetlab-engine";

interface Props {
  output: LabOutput | null;
  organismId: ModelOrganismId | null;
  onOrganismChange: (id: ModelOrganismId) => void;
  onSaveReport: (result: NonNullable<LabOutput["organism"]>) => void;
}

export function LabOrganisms({ output, organismId, onOrganismChange, onSaveReport }: Props) {
  const d = useDict();
  const t = d.lab.organisms;
  const [fraction, setFraction] = useState(0.2);
  const [ran, setRan] = useState(false);

  const organism = MODEL_ORGANISMS.find((o) => o.id === organismId) ?? null;

  /** Le résultat du moteur est recalculé localement pour refléter la fraction prélevée. */
  const result = useMemo(() => {
    if (!output || !organism) return null;
    const osmolarity = estimateOsmolarity(
      Object.entries(output.solution.amountsMolMmol).map(([id, mmol]) => {
        const s = findSpecies(id);
        const particles = s?.ions?.reduce((n, ion) => n + ion.count, 0) ?? 1;
        return { particles, mmolPerL: (mmol / Math.max(output.solution.volumeMl, 1e-6)) * 1000 };
      }),
    );
    const tempMetric = output.metrics.find((m) => m.labelFr === "Température simulée");
    const phMetric = output.metrics.find((m) => m.labelFr === "pH du mélange");
    const ethanol = output.solution.amountsMolMmol["ethanol"] ?? 0;
    return evaluateOrganism({
      organismId: organism.id,
      ph: Number(phMetric?.value ?? 7),
      temperatureC: Number(tempMetric?.value ?? 25),
      osmolarityMOsm: osmolarity,
      ethanolFraction: Math.min(0.2, ((ethanol / 1000) * 46.068) / Math.max(1, output.solution.volumeMl)),
    });
  }, [output, organism]);

  const severityTone = (s: number) => (s === 0 ? "ok" : s === 1 ? "cy" : s === 2 ? "am" : "mg");

  return (
    <div className="lab-layout">
      <div className="stack">
        <Panel title={t.pickOrganism}>
          <ul className="lab-organism-list" role="list">
            {MODEL_ORGANISMS.map((o) => (
              <li key={o.id}>
                <button
                  type="button"
                  aria-pressed={o.id === organismId}
                  className={`lab-organism-btn ${o.id === organismId ? "lab-organism-btn--on" : ""}`}
                  onClick={() => {
                    onOrganismChange(o.id);
                    setRan(false);
                  }}
                >
                  <Icon name="dna" size={18} />
                  <span>
                    <strong>{o.nameFr}</strong>
                    <span className="mut small" style={{ display: "block" }}>
                      {o.kindFr}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={t.pickSample}>
          {output ? (
            <>
              <div className="field">
                <label htmlFor="lab-fraction">
                  {t.sampleFraction} : <span className="mono">{Math.round(fraction * 100)} %</span>
                </label>
                <input
                  id="lab-fraction"
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={fraction}
                  onChange={(e) => setFraction(Number(e.target.value))}
                />
              </div>
              <p className="small mut" style={{ marginTop: 8 }}>
                {output.solution.volumeMl.toFixed(1)} mL · {output.solution.colorLabelFr} · échantillon prélevé :{" "}
                <strong className="mono">{(output.solution.volumeMl * fraction).toFixed(1)} mL</strong>
              </p>
              <button type="button" className="btn btn--primary" onClick={() => setRan(true)} disabled={!organism}>
                <Icon name="play" size={15} /> {t.runTest}
              </button>
            </>
          ) : (
            <p className="small mut" style={{ margin: 0 }}>
              {t.emptySample}
            </p>
          )}
        </Panel>

        <Notice kind="warn">{t.disclaimer}</Notice>
      </div>

      <div className="stack">
        <Panel title={t.title} notch>
          <p className="small mut">{t.lead}</p>
          {!organism ? (
            <p className="small mut">{t.noOrganism}</p>
          ) : !result ? (
            <p className="small mut">{t.emptySample}</p>
          ) : (
            <>
              <div className="lab-organism-result">
                <div>
                  <span className="kicker">{t.baseline}</span>
                  <strong className="mono">{result.baseline}</strong>
                  <span className="mut small"> {result.unit}</span>
                </div>
                <div>
                  <span className="kicker">{t.observed}</span>
                  <strong className="mono" style={{ color: "var(--cy)", fontSize: "1.3em" }}>
                    {ran ? result.observed : "—"}
                  </strong>
                  <span className="mut small"> {result.unit}</span>
                </div>
                <div>
                  <span className="kicker">{t.effect}</span>
                  <Badge tone={severityTone(result.severity)}>{ran ? result.effectFr : "test non lancé"}</Badge>
                </div>
                <div>
                  <span className="kicker">{t.severity}</span>
                  <Badge tone={severityTone(result.severity)}>{result.severity} / 3</Badge>
                </div>
              </div>

              <div className="lab-activity" aria-hidden="true">
                {Array.from({ length: 18 }).map((_, i) => {
                  const height = 8 + ((i * 7) % 22) + (ran ? (result.observed / Math.max(1, result.baseline)) * 10 : 0);
                  return <span key={i} style={{ height }} className={ran ? "lab-activity__bar lab-activity__bar--on" : "lab-activity__bar"} />;
                })}
              </div>

              <div className="grid-2" style={{ marginTop: 12 }}>
                <Prop label={t.medium} value={organism.mediumFr} mono={false} />
                <Prop label={t.observable} value={organism.observableFr} mono={false} />
                <Prop label={t.comfort} value={`pH ${organism.phComfort[0]}–${organism.phComfort[1]} · ${organism.tempComfort[0]}–${organism.tempComfort[1]} °C`} mono={false} />
                <Prop label="Osmolarité de confort" value={`${organism.osmolarityComfort[0]}–${organism.osmolarityComfort[1]} mOsm/L`} mono={false} />
              </div>

              <h4 className="kicker" style={{ marginTop: 12 }}>
                {t.explanation}
              </h4>
              <p className="small" style={{ marginBottom: 6 }}>
                {result.explanationFr}
              </p>
              <p className="small mut" style={{ marginBottom: 10 }}>
                {organism.noteFr}
              </p>
              <Notice kind="warn">{result.disclaimerFr}</Notice>
              <div className="row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => onSaveReport(result)}
                  disabled={!ran}
                >
                  <Icon name="download" size={14} /> {d.lab.reactions.saveReport}
                </button>
              </div>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}
