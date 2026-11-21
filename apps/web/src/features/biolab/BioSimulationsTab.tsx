import { useEffect, useState } from "react";
import {
  ALL_BIO_SCENARIOS,
  biolabToCsv,
  type BioLabInput,
  type BioLabOutput,
  type BioScenarioId,
  type BioSeries,
  type DialysisMode,
} from "@nexus-lab/biolab-engine";
import { BioScenePlayer } from "./BioScenePlayer";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, downloadText, useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import { BIOLAB_ENGINE_ID, engineRegistry } from "@/scientific/engines/registry";
import { labReportsStore } from "@/storage/labReports";
import { BioDisclosureCard } from "./BioDisclosureCard";

function BioChartSvg({ title, xLabel, yLabel, series }: { title: string; xLabel: string; yLabel: string; series: BioSeries[] }) {
  const allPts = series.flatMap((s) => s.points);
  if (allPts.length < 2) return null;
  const xs = allPts.map((p) => p.x);
  const ys = allPts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(...ys);
  const w = 480;
  const h = 230;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const X = (x: number) => padL + ((x - minX) / spanX) * (w - padL - padR);
  const Y = (y: number) => h - padB - ((y - minY) / spanY) * (h - padT - padB);

  return (
    <div className="bio-chart-box">
      <div className="row between" style={{ marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
        <strong className="small">{title}</strong>
        <div className="row" style={{ gap: 10 }}>
          {series.map((s) => (
            <span key={s.name} className="small row" style={{ gap: 5 }}>
              <span style={{ width: 10, height: 3, background: s.color, display: "inline-block" }} />
              {s.name}
            </span>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto" }} role="img" aria-label={title}>
        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--line)" />
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--line)" />
        {series.map((s) => {
          const dPath = s.points
            .map((p, idx) => `${idx === 0 ? "M" : "L"} ${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`)
            .join(" ");
          return <path key={s.name} d={dPath} fill="none" stroke={s.color} strokeWidth="2.4" />;
        })}
        <text x={(padL + w - padR) / 2} y={h - 6} textAnchor="middle" fill="var(--mut)" fontSize="11">
          {xLabel}
        </text>
        <text x={14} y={(padT + h - padB) / 2} transform={`rotate(-90 14 ${(padT + h - padB) / 2})`} textAnchor="middle" fill="var(--mut)" fontSize="11">
          {yLabel}
        </text>
      </svg>
    </div>
  );
}

const DNA_PRESETS = [
  { label: "Séquence école 1 (Met-Ala-Gly-STOP)", seq: "ATGGCCGGTTAA" },
  { label: "Séquence école 2 (Met-Phe-Lys-Ser-Trp-STOP)", seq: "ATGTTTAAATCCTGGTGA" },
  { label: "Lecture partielle (sans STOP final)", seq: "ATGGCTGAACGTACC" },
];

export function BioSimulationsTab() {
  const d = useDict();
  const st = d.biolab.sims;
  const b = d.biolab.sims;
  const toast = useToast();

  const [scenarioId, setScenarioId] = useState<BioScenarioId>("enzyme-kinetics");

  // Enzyme kinetics
  const [vMax, setVMax] = useState(25);
  const [km, setKm] = useState(5);
  const [maxSub, setMaxSub] = useState(40);
  const [inhRatio, setInhRatio] = useState(1);

  // Membrane osmosis
  const [osmInt, setOsmInt] = useState(300);
  const [osmExt, setOsmExt] = useState(180);
  const [tempC, setTempC] = useState(25);

  // Central dogma
  const [dnaSeq, setDnaSeq] = useState("ATGGCCGGTTAA");
  const [dnaNote, setDnaNote] = useState("");

  // Cellular respiration
  const [glucoseMoles, setGlucoseMoles] = useState(1);
  const [pathwayMode, setPathwayMode] = useState<0 | 1 | 2>(0);

  // Photosynthesis (1.1.0)
  const [lightIntensity, setLightIntensity] = useState(0.7);
  const [co2Availability, setCo2Availability] = useState(0.5);
  const [photoTempC, setPhotoTempC] = useState(25);
  const [photoDuration, setPhotoDuration] = useState(30);

  // Mitosis (1.1.0)
  const [initialCells, setInitialCells] = useState(1);
  const [cycles, setCycles] = useState(2);
  const [doublingTime, setDoublingTime] = useState(90);

  // Dialysis (1.1.0)
  const [insideConc, setInsideConc] = useState(200);
  const [outsideConc, setOutsideConc] = useState(40);
  const [dialysisMode, setDialysisMode] = useState<DialysisMode>("dialyse");
  const [dialysisDuration, setDialysisDuration] = useState(60);

  // Action potential (1.1.0)
  const [stimulus, setStimulus] = useState(0.5);
  const [apTempC, setApTempC] = useState(25);
  const [apDuration, setApDuration] = useState(20);

  const [output, setOutput] = useState<BioLabOutput | null>(null);
  const [meta, setMeta] = useState<CalculationMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const engine = engineRegistry.get<BioLabInput, BioLabOutput>(BIOLAB_ENGINE_ID);
    if (!engine) return;
    const ctrl = new AbortController();

    const inputs: { [K in BioScenarioId]: Extract<BioLabInput, { scenarioId: K }> } = {
      "enzyme-kinetics": {
        scenarioId: "enzyme-kinetics",
        params: { vMax, km, maxSubstrate: maxSub, inhibitorRatio: inhRatio },
      },
      "membrane-osmosis": {
        scenarioId: "membrane-osmosis",
        params: {
          internalOsmolarity_mOsm: osmInt,
          externalOsmolarity_mOsm: osmExt,
          temperature_C: tempC,
        },
      },
      "central-dogma": { scenarioId: "central-dogma", params: { codingDna: dnaSeq, label: dnaNote } },
      "cellular-respiration": { scenarioId: "cellular-respiration", params: { glucoseMoles, pathwayMode } },
      photosynthesis: {
        scenarioId: "photosynthesis",
        params: {
          lightIntensity,
          co2Availability,
          temperature_C: photoTempC,
          durationMin: photoDuration,
        },
      },
      mitosis: {
        scenarioId: "mitosis",
        params: { initialCells, cycles, doublingTimeMin: doublingTime },
      },
      dialysis: {
        scenarioId: "dialysis",
        params: {
          insideConcentration_mM: insideConc,
          outsideConcentration_mM: outsideConc,
          mode: dialysisMode,
          durationMin: dialysisDuration,
        },
      },
      "action-potential": {
        scenarioId: "action-potential",
        params: { stimulus, temperature_C: apTempC, durationMs: apDuration },
      },
    };
    const input: BioLabInput = inputs[scenarioId];

    void engine.run(input, { signal: ctrl.signal }).then((res) => {
      if (ctrl.signal.aborted) return;
      setMeta(res.metadata);
      if (res.ok) {
        setOutput(res.value);
        setError(null);
      } else {
        setOutput(null);
        setError(res.error);
      }
    });

    return () => ctrl.abort();
  }, [
    scenarioId,
    vMax,
    km,
    maxSub,
    inhRatio,
    osmInt,
    osmExt,
    tempC,
    dnaSeq,
    dnaNote,
    glucoseMoles,
    pathwayMode,
    lightIntensity,
    co2Availability,
    photoTempC,
    photoDuration,
    initialCells,
    cycles,
    doublingTime,
    insideConc,
    outsideConc,
    dialysisMode,
    dialysisDuration,
    stimulus,
    apTempC,
    apDuration,
  ]);

  const handleSaveReport = async () => {
    if (!output) return;
    const saved = await labReportsStore.save({
      kind: "biolab",
      title: output.title,
      summary: output.summary,
      observations: `Modèle éducatif abstrait (${output.disclosure.abstractionLevel}).`,
      engineId: BIOLAB_ENGINE_ID,
      engineVersion: meta?.engineVersion ?? "1.0.0",
    });
    if (saved) toast.push(b.savedReport, "ok");
  };

  return (
    <div className="bio-layout">
      <Panel title={b.scenariosTitle} className="stack">
        <div className="bio-scenario-list">
          {ALL_BIO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`bio-scenario-btn ${sc.id === scenarioId ? "bio-scenario-btn--active" : ""}`}
              onClick={() => setScenarioId(sc.id)}
            >
              <div className="row between" style={{ gap: 6 }}>
                <strong>{sc.title}</strong>
                <Badge tone="vio">{sc.category}</Badge>
              </div>
              <span className="mut small">{sc.subtitle}</span>
            </button>
          ))}
        </div>
      </Panel>

      <div className="stack">
        <Panel title={b.parametersTitle} className="stack">
          {scenarioId === "enzyme-kinetics" && (
            <div className="bio-controls">
              <label className="field">
                <span>Vmax théorique ({vMax} µmol·L⁻¹·s⁻¹)</span>
                <input type="range" min={2} max={100} step={1} value={vMax} onChange={(e) => setVMax(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>Constante Km ({km} mmol·L⁻¹)</span>
                <input type="range" min={0.5} max={25} step={0.5} value={km} onChange={(e) => setKm(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>[S]max tracé ({maxSub} mmol·L⁻¹)</span>
                <input type="range" min={10} max={120} step={5} value={maxSub} onChange={(e) => setMaxSub(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>Inhibition compétitive [I]/Ki ({inhRatio})</span>
                <input type="range" min={0} max={4} step={0.5} value={inhRatio} onChange={(e) => setInhRatio(Number(e.target.value))} />
              </label>
            </div>
          )}

          {scenarioId === "membrane-osmosis" && (
            <div className="bio-controls">
              <label className="field">
                <span>Osmolarité interne ({osmInt} mOsm/L)</span>
                <input type="range" min={150} max={500} step={10} value={osmInt} onChange={(e) => setOsmInt(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>Osmolarité externe ({osmExt} mOsm/L)</span>
                <input type="range" min={80} max={650} step={10} value={osmExt} onChange={(e) => setOsmExt(Number(e.target.value))} />
              </label>
              <label className="field">
                <span>Température ({tempC} °C)</span>
                <input type="range" min={5} max={45} step={1} value={tempC} onChange={(e) => setTempC(Number(e.target.value))} />
              </label>
            </div>
          )}

          {scenarioId === "central-dogma" && (
            <div className="stack">
              <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                {DNA_PRESETS.map((p) => (
                  <button key={p.label} type="button" className="btn btn--sm" onClick={() => setDnaSeq(p.seq)}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="bio-controls">
                <div className="field">
                  <label htmlFor="bio-dna-seq">{b.dnaInputLabel}</label>
                  <input
                    id="bio-dna-seq"
                    className="input mono"
                    value={dnaSeq}
                    maxLength={90}
                    onChange={(e) => setDnaSeq(e.target.value)}
                    placeholder="ATGGCCGGTTAA"
                  />
                </div>
                <div className="field">
                  <label htmlFor="bio-dna-note">{b.dnaNoteLabel}</label>
                  <input
                    id="bio-dna-note"
                    className="input"
                    value={dnaNote}
                    maxLength={80}
                    onChange={(e) => setDnaNote(e.target.value)}
                    placeholder={b.dnaNotePlaceholder}
                  />
                </div>
              </div>
            </div>
          )}

          {scenarioId === "cellular-respiration" && (
            <div className="bio-controls">
              <div className="field">
                <label htmlFor="bio-pathway">{b.pathwayLabel}</label>
                <select
                  id="bio-pathway"
                  className="select"
                  value={pathwayMode}
                  onChange={(e) => setPathwayMode(Number(e.target.value) as 0 | 1 | 2)}
                >
                  <option value={0}>Respiration cellulaire aérobie</option>
                  <option value={1}>Fermentation lactique (modèle scolaire)</option>
                  <option value={2}>Fermentation alcoolique (bilan abstrait)</option>
                </select>
              </div>
              <label className="field">
                <span>Équivalents molaires de glucose ({glucoseMoles} mol)</span>
                <input type="range" min={0.5} max={10} step={0.5} value={glucoseMoles} onChange={(e) => setGlucoseMoles(Number(e.target.value))} />
              </label>
            </div>
          )}
          {scenarioId === "photosynthesis" && (
            <div className="bio-controls">
              <label className="field">
                <span>
                  {st.photoLight} ({Math.round(lightIntensity * 100)} %)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={lightIntensity}
                  onChange={(e) => setLightIntensity(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.photoCo2} ({Math.round(co2Availability * 100)} %)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={co2Availability}
                  onChange={(e) => setCo2Availability(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.photoTemp} ({photoTempC} °C)
                </span>
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  value={photoTempC}
                  onChange={(e) => setPhotoTempC(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.photoDuration} ({photoDuration} min)
                </span>
                <input
                  type="range"
                  min={5}
                  max={120}
                  step={5}
                  value={photoDuration}
                  onChange={(e) => setPhotoDuration(Number(e.target.value))}
                />
              </label>
            </div>
          )}

          {scenarioId === "mitosis" && (
            <div className="bio-controls">
              <label className="field">
                <span>
                  {st.mitosisCells} ({initialCells})
                </span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={1}
                  value={initialCells}
                  onChange={(e) => setInitialCells(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.mitosisCycles} ({cycles})
                </span>
                <input
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={cycles}
                  onChange={(e) => setCycles(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.mitosisDoubling} ({doublingTime} min)
                </span>
                <input
                  type="range"
                  min={60}
                  max={240}
                  step={10}
                  value={doublingTime}
                  onChange={(e) => setDoublingTime(Number(e.target.value))}
                />
              </label>
            </div>
          )}

          {scenarioId === "dialysis" && (
            <div className="bio-controls">
              <div className="field">
                <label htmlFor="bio-dialysis-mode">{st.dialysisMode}</label>
                <select
                  id="bio-dialysis-mode"
                  className="select"
                  value={dialysisMode}
                  onChange={(e) => setDialysisMode(e.target.value as DialysisMode)}
                >
                  <option value="diffusion-simple">Diffusion simple</option>
                  <option value="dialyse">Dialyse (membrane semi-perméable)</option>
                  <option value="filtration">Filtration (gradient imposé)</option>
                </select>
              </div>
              <label className="field">
                <span>
                  {st.dialysisInside} ({insideConc} mmol/L)
                </span>
                <input
                  type="range"
                  min={0}
                  max={400}
                  step={10}
                  value={insideConc}
                  onChange={(e) => setInsideConc(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.dialysisOutside} ({outsideConc} mmol/L)
                </span>
                <input
                  type="range"
                  min={0}
                  max={400}
                  step={10}
                  value={outsideConc}
                  onChange={(e) => setOutsideConc(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.dialysisDuration} ({dialysisDuration} min)
                </span>
                <input
                  type="range"
                  min={10}
                  max={180}
                  step={10}
                  value={dialysisDuration}
                  onChange={(e) => setDialysisDuration(Number(e.target.value))}
                />
              </label>
            </div>
          )}

          {scenarioId === "action-potential" && (
            <div className="bio-controls">
              <label className="field">
                <span>
                  {st.apStimulus} ({Math.round(stimulus * 100)} % · seuil 35 %)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={stimulus}
                  onChange={(e) => setStimulus(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.apTemp} ({apTempC} °C)
                </span>
                <input
                  type="range"
                  min={10}
                  max={40}
                  step={1}
                  value={apTempC}
                  onChange={(e) => setApTempC(Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span>
                  {st.apDuration} ({apDuration} ms)
                </span>
                <input
                  type="range"
                  min={4}
                  max={40}
                  step={1}
                  value={apDuration}
                  onChange={(e) => setApDuration(Number(e.target.value))}
                />
              </label>
            </div>
          )}
        </Panel>

        {error && <Notice kind="error">{error}</Notice>}

        {output && (
          <Panel
            title={output.title}
            action={
              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => downloadText(`nexus-lab-biolab-${output.scenarioId}.csv`, biolabToCsv(output), "text/csv")}
                >
                  <Icon name="download" size={14} /> CSV
                </button>
                <button type="button" className="btn btn--sm" onClick={() => void handleSaveReport()}>
                  <Icon name="check" size={14} /> {b.saveReportAction}
                </button>
              </div>
            }
            className="stack"
          >
            <p className="small" style={{ margin: 0 }}>{output.summary}</p>

            <div className="bio-metrics">
              {output.metrics.map((metric) => (
                <div className="bio-metric" key={metric.label}>
                  <div className="mut small">{metric.label}</div>
                  <div className="mono" style={{ fontSize: "1.05rem" }}>
                    {metric.value} {metric.unit ?? ""}
                  </div>
                </div>
              ))}
            </div>

            {output.dogmaDetails && (
              <div className="bio-metric stack" style={{ gap: 6 }}>
                <div className="small">
                  <strong>ADN codant (5'→3') :</strong> <span className="mono">{output.dogmaDetails.codingDna5to3}</span>
                </div>
                <div className="small">
                  <strong>ADN matrice (3'→5') :</strong> <span className="mono">{output.dogmaDetails.templateDna3to5}</span>
                </div>
                <div className="small">
                  <strong>ARNm transcrit (5'→3') :</strong> <span className="mono">{output.dogmaDetails.mrna5to3}</span>
                </div>
                <div className="small">
                  <strong>Peptide (3 lettres) :</strong> <span className="mono">{output.dogmaDetails.aminoAcids3.join(" - ")}</span>
                </div>
              </div>
            )}

            {output.scene && <BioScenePlayer scene={output.scene} />}

            {output.chart && (
              <BioChartSvg
                title={output.chart.title}
                xLabel={output.chart.xLabel}
                yLabel={output.chart.yLabel}
                series={output.chart.series}
              />
            )}

            <div style={{ overflowX: "auto" }}>
              <table className="bio-table">
                <thead>
                  <tr>
                    {output.table.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {output.table.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className={typeof cell === "number" ? "mono" : undefined}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              {output.explanation.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>

            <BioDisclosureCard disclosure={output.disclosure} />
            {meta && <CalculationMeta meta={meta} />}
          </Panel>
        )}
      </div>
    </div>
  );
}
