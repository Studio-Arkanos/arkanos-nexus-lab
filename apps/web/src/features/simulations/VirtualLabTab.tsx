import { useEffect, useMemo, useState } from "react";
import {
  BENIGN_LIQUIDS,
  VIRTUAL_EXPERIMENTS,
  VIRTUAL_LAB_ENGINE_ID,
  virtualLabToCsv,
  type VirtualExperimentId,
  type VirtualLabInput,
  type VirtualLabOutput,
} from "@nexus-lab/reaction-engine";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import { Badge, downloadText, Notice, Panel, StatusBadge, useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import { engineRegistry } from "@/scientific/engines/registry";
import { labReportsStore } from "@/storage/labReports";
import { VirtualApparatusSvg, VirtualChartSvg } from "./VirtualLabApparatus";

const DEFAULT_PARAMS: Record<VirtualExperimentId, Record<string, number | string | boolean>> = {
  "density-identification": { liquid: "water", volumeMl: 50 },
  "aqueous-dilution": { c1: 1.0, v1Ml: 20, v2Ml: 100 },
  "ph-pedagogical": { mode: "acid", exponent: 2 },
  "phase-change-water": { massG: 100, tStartC: -15, heatKj: 150 },
  "mass-conservation": { reactantMassG: 120, closedSystem: true },
};

export function VirtualLabTab() {
  const d = useDict();
  const s = d.simulations.virtualLab;
  const toast = useToast();

  const [experimentId, setExperimentId] = useState<VirtualExperimentId>("density-identification");
  const [params, setParams] = useState<Record<string, number | string | boolean>>(DEFAULT_PARAMS["density-identification"]);
  const [observations, setObservations] = useState("");
  const [output, setOutput] = useState<VirtualLabOutput | null>(null);
  const [meta, setMeta] = useState<CalculationMetadata | null>(null);

  const def = useMemo(() => VIRTUAL_EXPERIMENTS.find((e) => e.id === experimentId)!, [experimentId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const engine = engineRegistry.get<VirtualLabInput, VirtualLabOutput>(VIRTUAL_LAB_ENGINE_ID);
      if (!engine) return;
      const res = await engine.run({ experimentId, params });
      if (cancelled) return;
      setMeta(res.metadata);
      if (res.ok) setOutput(res.value);
    })();
    return () => {
      cancelled = true;
    };
  }, [experimentId, params]);

  function selectExperiment(id: VirtualExperimentId) {
    setExperimentId(id);
    setParams({ ...DEFAULT_PARAMS[id] });
    setObservations("");
  }

  function handleReset() {
    setParams({ ...DEFAULT_PARAMS[experimentId] });
    setObservations("");
  }

  function handleExportCsv() {
    if (!output) return;
    downloadText(`nexus-lab-${output.experimentId}.csv`, virtualLabToCsv(output), "text/csv");
  }

  function handleExportJson() {
    if (!output || !meta) return;
    downloadText(
      `nexus-lab-${output.experimentId}.json`,
      JSON.stringify({ experiment: output, observations, metadata: meta }, null, 2),
      "application/json",
    );
  }

  async function handleSaveReport() {
    if (!output || !meta) return;
    const saved = await labReportsStore.save({
      kind: "virtual-lab",
      title: output.titleFr,
      summary: output.summaryFr,
      observations: observations.trim() || "(Aucune observation personnelle saisie)",
      engineId: meta.engine,
      engineVersion: meta.engineVersion,
    });
    if (saved) toast.push(s.savedReport, "ok");
    else toast.push(d.status.error, "error");
  }

  return (
    <div className="stack">
      <Notice kind="warn">{s.disclaimerBanner}</Notice>

      <div className="vlab-layout">
        <Panel title={s.experimentsTitle}>
          <div className="vlab-exp-list">
            {VIRTUAL_EXPERIMENTS.map((exp) => (
              <button
                key={exp.id}
                type="button"
                className={`vlab-exp-btn ${exp.id === experimentId ? "vlab-exp-btn--active" : ""}`}
                onClick={() => selectExperiment(exp.id)}
              >
                <div className="row between" style={{ marginBottom: 4 }}>
                  <strong className="small">{exp.titleFr}</strong>
                  <Badge tone="cy">{exp.modelLevel}</Badge>
                </div>
                <div className="mut small">{exp.subtitleFr}</div>
              </button>
            ))}
          </div>

          <div className="stack" style={{ marginTop: 14 }}>
            <div className="small">
              <strong>{s.objectivesLabel}</strong>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {def.objectivesFr.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>
            <div className="small">
              <strong>{s.modelLabel} :</strong> <span className="mono">{def.modelFormula}</span>
            </div>
            <div className="small mut">
              <strong>{s.limitsLabel}</strong>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {def.limitsFr.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>

        <div className="stack">
          <Panel
            title={def.titleFr}
            notch
            action={
              <div className="row">
                <button type="button" className="btn btn--sm" onClick={handleReset}>
                  <Icon name="refresh" size={14} /> {d.actions.reset}
                </button>
                <button type="button" className="btn btn--sm" onClick={handleExportCsv}>
                  <Icon name="download" size={14} /> CSV
                </button>
                <button type="button" className="btn btn--sm" onClick={handleExportJson}>
                  <Icon name="download" size={14} /> JSON
                </button>
              </div>
            }
          >
            {/* Paramètres dynamiques par expérience */}
            <div className="vlab-controls" style={{ marginBottom: 14 }}>
              {experimentId === "density-identification" && (
                <>
                  <div className="vlab-field">
                    <label htmlFor="vl-liquid" className="small mut">
                      Liquide de référence
                    </label>
                    <select
                      id="vl-liquid"
                      className="select"
                      value={String(params.liquid ?? "water")}
                      onChange={(e) => setParams({ ...params, liquid: e.target.value })}
                    >
                      {Object.entries(BENIGN_LIQUIDS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="vlab-field">
                    <label htmlFor="vl-vol" className="small mut">
                      Volume virtuel V : <span className="mono">{String(params.volumeMl ?? 50)} mL</span>
                    </label>
                    <input
                      id="vl-vol"
                      type="range"
                      min={10}
                      max={250}
                      step={5}
                      value={Number(params.volumeMl ?? 50)}
                      onChange={(e) => setParams({ ...params, volumeMl: Number(e.target.value) })}
                    />
                  </div>
                </>
              )}

              {experimentId === "aqueous-dilution" && (
                <>
                  <div className="vlab-field">
                    <label htmlFor="vl-c1" className="small mut">
                      C₁ (mol/L) : <span className="mono">{String(params.c1 ?? 1)}</span>
                    </label>
                    <input
                      id="vl-c1"
                      type="range"
                      min={0.1}
                      max={2.0}
                      step={0.1}
                      value={Number(params.c1 ?? 1)}
                      onChange={(e) => setParams({ ...params, c1: Number(e.target.value) })}
                    />
                  </div>
                  <div className="vlab-field">
                    <label htmlFor="vl-v1" className="small mut">
                      V₁ prélevé (mL) : <span className="mono">{String(params.v1Ml ?? 20)}</span>
                    </label>
                    <input
                      id="vl-v1"
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      value={Number(params.v1Ml ?? 20)}
                      onChange={(e) => {
                        const nextV1 = Number(e.target.value);
                        setParams({ ...params, v1Ml: nextV1, v2Ml: Math.max(nextV1, Number(params.v2Ml ?? 100)) });
                      }}
                    />
                  </div>
                  <div className="vlab-field">
                    <label htmlFor="vl-v2" className="small mut">
                      V₂ final (mL) : <span className="mono">{String(params.v2Ml ?? 100)}</span>
                    </label>
                    <input
                      id="vl-v2"
                      type="range"
                      min={Number(params.v1Ml ?? 20)}
                      max={1000}
                      step={10}
                      value={Number(params.v2Ml ?? 100)}
                      onChange={(e) => setParams({ ...params, v2Ml: Number(e.target.value) })}
                    />
                  </div>
                </>
              )}

              {experimentId === "ph-pedagogical" && (
                <>
                  <div className="vlab-field">
                    <label htmlFor="vl-ph-mode" className="small mut">
                      Type de solution modèle
                    </label>
                    <select
                      id="vl-ph-mode"
                      className="select"
                      value={String(params.mode ?? "acid")}
                      onChange={(e) => setParams({ ...params, mode: e.target.value })}
                    >
                      <option value="acid">Acide fort modèle (H₃O⁺)</option>
                      <option value="neutral">Eau pure modèle (neutre)</option>
                      <option value="base">Base forte modèle (OH⁻)</option>
                    </select>
                  </div>
                  <div className="vlab-field">
                    <label htmlFor="vl-ph-exp" className="small mut">
                      Concentration 10⁻ⁿ : <span className="mono">10⁻{String(params.exponent ?? 2)} mol/L</span>
                    </label>
                    <input
                      id="vl-ph-exp"
                      type="range"
                      min={1}
                      max={6}
                      step={1}
                      value={Number(params.exponent ?? 2)}
                      onChange={(e) => setParams({ ...params, exponent: Number(e.target.value) })}
                    />
                  </div>
                </>
              )}

              {experimentId === "phase-change-water" && (
                <>
                  <div className="vlab-field">
                    <label htmlFor="vl-mass-water" className="small mut">
                      Masse d'eau : <span className="mono">{String(params.massG ?? 100)} g</span>
                    </label>
                    <input
                      id="vl-mass-water"
                      type="range"
                      min={20}
                      max={300}
                      step={10}
                      value={Number(params.massG ?? 100)}
                      onChange={(e) => setParams({ ...params, massG: Number(e.target.value) })}
                    />
                  </div>
                  <div className="vlab-field">
                    <label htmlFor="vl-heat" className="small mut">
                      Énergie apportée Q : <span className="mono">{String(params.heatKj ?? 150)} kJ</span>
                    </label>
                    <input
                      id="vl-heat"
                      type="range"
                      min={10}
                      max={380}
                      step={5}
                      value={Number(params.heatKj ?? 150)}
                      onChange={(e) => setParams({ ...params, heatKj: Number(e.target.value) })}
                    />
                  </div>
                </>
              )}

              {experimentId === "mass-conservation" && (
                <>
                  <div className="vlab-field">
                    <label htmlFor="vl-react-mass" className="small mut">
                      Masse initiale : <span className="mono">{String(params.reactantMassG ?? 120)} g</span>
                    </label>
                    <input
                      id="vl-react-mass"
                      type="range"
                      min={50}
                      max={400}
                      step={10}
                      value={Number(params.reactantMassG ?? 120)}
                      onChange={(e) => setParams({ ...params, reactantMassG: Number(e.target.value) })}
                    />
                  </div>
                  <div className="vlab-field">
                    <span className="small mut">Configuration de l'enceinte</span>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => setParams({ ...params, closedSystem: !params.closedSystem })}
                    >
                      {params.closedSystem ? "Système fermé (bouchon hermétique)" : "Système ouvert (gaz libre)"}
                    </button>
                  </div>
                </>
              )}
            </div>

            {output && (
              <div className="stack">
                <div className="vlab-metrics">
                  {output.metrics.map((m) => (
                    <div key={m.label} className="vlab-metric">
                      <div className="row between" style={{ marginBottom: 4 }}>
                        <span className="small mut">{m.label}</span>
                        <StatusBadge status={m.status} />
                      </div>
                      <div className="mono" style={{ fontSize: "1.1rem", fontWeight: 700 }}>
                        {m.value} {m.unit ?? ""}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="vlab-stage">
                  <div className="vlab-apparatus-box">
                    <VirtualApparatusSvg output={output} />
                    <span className="small mut" style={{ textAlign: "center" }}>
                      {s.simulatedLabel}
                    </span>
                  </div>
                  <div className="vlab-chart-box">
                    <VirtualChartSvg output={output} />
                  </div>
                </div>

                <p className="small" style={{ margin: 0 }}>
                  {output.explanationFr}
                </p>

                <table className="rxn-table">
                  <thead>
                    <tr>
                      {output.tableColumns.map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {output.tableRows.map((row, idx) => (
                      <tr key={idx}>
                        {output.tableColumns.map((col) => (
                          <td key={col} className="mono">
                            {row[col]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {meta && (
              <div style={{ marginTop: 12 }}>
                <CalculationMeta meta={meta} />
              </div>
            )}
          </Panel>

          <Panel
            title={s.observationsTitle}
            action={
              <button type="button" className="btn btn--primary btn--sm" onClick={() => void handleSaveReport()}>
                <Icon name="folder" size={14} /> {s.saveReportAction}
              </button>
            }
          >
            <label htmlFor="vlab-obs" className="sr-only">
              {s.observationsTitle}
            </label>
            <textarea
              id="vlab-obs"
              className="textarea"
              rows={3}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder={s.observationsPlaceholder}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
