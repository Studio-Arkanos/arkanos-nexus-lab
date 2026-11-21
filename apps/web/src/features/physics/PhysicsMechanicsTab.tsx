import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MECHANICS_ENGINE_ID,
  formatMeasurement,
  type MechanicsExperiment,
  type MechanicsInput,
  type MechanicsPoint,
  type MechanicsResult,
  type Measurement,
} from "@nexus-lab/physics-engine";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import { Badge, downloadText, Notice, Panel, useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import { engineRegistry } from "@/scientific/engines/registry";
import { labReportsStore } from "@/storage/labReports";
import { SeriesChart, TrajectoryChart } from "./PhysicsCharts";

/** Paramètres modifiables par l'élève, en unités SI. */
interface Params {
  height: number;
  initialSpeed: number;
  launchSpeed: number;
  launchAngleDeg: number;
  length: number;
  amplitudeDeg: number;
  gravity: number;
  gravityUncertainty: number;
  heightUncertainty: number;
  lengthUncertainty: number;
}

const DEFAULTS: Record<MechanicsExperiment, Params> = {
  "free-fall": {
    height: 20,
    initialSpeed: 0,
    launchSpeed: 20,
    launchAngleDeg: 45,
    length: 1,
    amplitudeDeg: 5,
    gravity: 9.81,
    gravityUncertainty: 0.01,
    heightUncertainty: 0.1,
    lengthUncertainty: 0.01,
  },
  projectile: {
    height: 20,
    initialSpeed: 0,
    launchSpeed: 20,
    launchAngleDeg: 45,
    length: 1,
    amplitudeDeg: 5,
    gravity: 9.81,
    gravityUncertainty: 0.01,
    heightUncertainty: 0.1,
    lengthUncertainty: 0.01,
  },
  pendulum: {
    height: 20,
    initialSpeed: 0,
    launchSpeed: 20,
    launchAngleDeg: 45,
    length: 1,
    amplitudeDeg: 5,
    gravity: 9.81,
    gravityUncertainty: 0.01,
    heightUncertainty: 0.1,
    lengthUncertainty: 0.01,
  },
};

const EXPERIMENT_ORDER: MechanicsExperiment[] = ["free-fall", "projectile", "pendulum"];

function buildInput(experiment: MechanicsExperiment, p: Params): MechanicsInput {
  const gravity: Measurement = { value: p.gravity, uncertainty: p.gravityUncertainty, symbol: "g" };
  if (experiment === "free-fall") {
    return {
      experiment,
      gravity,
      height: p.height,
      initialSpeed: p.initialSpeed,
      heightUncertainty: p.heightUncertainty,
      speedUncertainty: 0,
    };
  }
  if (experiment === "projectile") {
    return { experiment, gravity, launchSpeed: p.launchSpeed, launchAngleDeg: p.launchAngleDeg, speedUncertainty: 0 };
  }
  return {
    experiment,
    gravity,
    length: p.length,
    amplitudeDeg: p.amplitudeDeg,
    lengthUncertainty: p.lengthUncertainty,
  };
}

/**
 * Chute libre : le moteur renvoie la trajectoire (x = 0, y = altitude). On trace donc y(t),
 * ce qui est la lecture physique attendue (altitude en fonction du temps).
 */
function asAltitudeSeries(points: readonly MechanicsPoint[]): MechanicsPoint[] {
  return points.map((pt) => ({ t: pt.t, x: 0, y: pt.y }));
}

export function PhysicsMechanicsTab() {
  const d = useDict();
  const s = d.physics.mechanics;
  const toast = useToast();

  // Pré-remplissage depuis un lien de parcours guidé (`/physique?exp=free-fall&h=20&g=1.62`).
  // Lu une seule fois au montage : ensuite l'élève est maître de ses curseurs, et un paramètre d'URL
  // ne doit pas reprendre la main sur ce qu'il vient de régler.
  const [search] = useSearchParams();
  const initial = useMemo(() => {
    const exp = search.get("exp");
    const known: MechanicsExperiment[] = ["free-fall", "projectile", "pendulum"];
    const experiment0 = known.includes(exp as MechanicsExperiment) ? (exp as MechanicsExperiment) : "free-fall";
    const base = { ...DEFAULTS[experiment0] };
    const h = Number(search.get("h"));
    const g = Number(search.get("g"));
    const angle = Number(search.get("angle"));
    const speed = Number(search.get("v"));
    if (Number.isFinite(h) && h > 0) base.height = h;
    if (Number.isFinite(g) && g > 0) base.gravity = g;
    if (Number.isFinite(angle) && angle > 0) base.launchAngleDeg = angle;
    if (Number.isFinite(speed) && speed > 0) base.launchSpeed = speed;
    return { experiment: experiment0, params: base };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [experiment, setExperiment] = useState<MechanicsExperiment>(initial.experiment);
  const [params, setParams] = useState<Params>(initial.params);
  const [result, setResult] = useState<MechanicsResult | null>(null);
  const [meta, setMeta] = useState<CalculationMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [observations, setObservations] = useState("");

  const input = useMemo(() => buildInput(experiment, params), [experiment, params]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const engine = engineRegistry.get<MechanicsInput, MechanicsResult>(MECHANICS_ENGINE_ID);
      if (!engine) {
        if (!cancelled) setError(s.engineMissing);
        return;
      }
      const res = await engine.run(input);
      if (cancelled) return;
      setMeta(res.metadata);
      if (res.ok) {
        setResult(res.value);
        setError(null);
      } else {
        setResult(null);
        setError(res.error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [input, s.engineMissing]);

  function selectExperiment(next: MechanicsExperiment) {
    setExperiment(next);
    setParams({ ...DEFAULTS[next] });
    setObservations("");
  }

  function set<K extends keyof Params>(key: K, value: number) {
    setParams((prev) => ({ ...prev, [key]: value }));
  }

  function handleExportCsv() {
    if (!result) return;
    const lines = ["t_s,x_m,y_m", ...result.trajectory.map((p) => `${p.t},${p.x},${p.y}`)];
    downloadText(`nexus-lab-${result.experiment}.csv`, lines.join("\n"), "text/csv");
  }

  function handleExportJson() {
    if (!result || !meta) return;
    downloadText(
      `nexus-lab-${result.experiment}.json`,
      JSON.stringify({ parameters: input, result, observations, metadata: meta }, null, 2),
      "application/json",
    );
  }

  async function handleSaveReport() {
    if (!result || !meta) return;
    const saved = await labReportsStore.save({
      kind: "physics",
      title: result.experimentLabel,
      summary: summaryOf(result),
      observations: observations.trim() || s.noObservations,
      engineId: meta.engine,
      engineVersion: meta.engineVersion,
    });
    if (saved) toast.push(s.savedReport, "ok");
    else toast.push(d.status.error, "error");
  }

  /** Résumé une ligne, construit uniquement à partir des grandeurs réellement calculées. */
  function summaryOf(r: MechanicsResult): string {
    const parts: string[] = [];
    if (r.output.duration) parts.push(`${s.durationLabel} = ${formatMeasurement(r.output.duration, "s")}`);
    if (r.output.impactSpeed) parts.push(`${s.impactSpeedLabel} = ${formatMeasurement(r.output.impactSpeed, "m/s")}`);
    if (r.output.range) parts.push(`${s.rangeLabel} = ${formatMeasurement(r.output.range, "m")}`);
    if (r.output.maxHeight) parts.push(`${s.maxHeightLabel} = ${formatMeasurement(r.output.maxHeight, "m")}`);
    if (r.output.flightTime) parts.push(`${s.flightTimeLabel} = ${formatMeasurement(r.output.flightTime, "s")}`);
    if (r.output.period) parts.push(`${s.periodLabel} = ${formatMeasurement(r.output.period, "s")}`);
    if (r.output.frequency) parts.push(`${s.frequencyLabel} = ${formatMeasurement(r.output.frequency, "Hz")}`);
    return parts.join(" · ");
  }

  const metrics: Array<{ label: string; text: string }> = [];
  if (result) {
    if (result.output.duration) {
      metrics.push({ label: s.durationLabel, text: formatMeasurement(result.output.duration, "s") });
    }
    if (result.output.impactSpeed) {
      metrics.push({ label: s.impactSpeedLabel, text: formatMeasurement(result.output.impactSpeed, "m/s") });
    }
    if (result.output.range) metrics.push({ label: s.rangeLabel, text: formatMeasurement(result.output.range, "m") });
    if (result.output.maxHeight) {
      metrics.push({ label: s.maxHeightLabel, text: formatMeasurement(result.output.maxHeight, "m") });
    }
    if (result.output.flightTime) {
      metrics.push({ label: s.flightTimeLabel, text: formatMeasurement(result.output.flightTime, "s") });
    }
    if (result.output.period) metrics.push({ label: s.periodLabel, text: formatMeasurement(result.output.period, "s") });
    if (result.output.frequency) {
      metrics.push({ label: s.frequencyLabel, text: formatMeasurement(result.output.frequency, "Hz") });
    }
  }

  return (
    <div className="stack">
      <Notice kind="warn">{s.disclaimerBanner}</Notice>

      <div className="phy-layout">
        <Panel title={s.experimentsTitle}>
          <div className="phy-exp-list">
            {EXPERIMENT_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`phy-exp-btn ${id === experiment ? "phy-exp-btn--active" : ""}`}
                onClick={() => selectExperiment(id)}
              >
                <div className="row between" style={{ marginBottom: 4 }}>
                  <strong className="small">{s.experiments[id].title}</strong>
                  <Badge tone="cy">L1</Badge>
                </div>
                <div className="mut small">{s.experiments[id].subtitle}</div>
              </button>
            ))}
          </div>

          <div className="stack" style={{ marginTop: 14 }}>
            <div className="small">
              <strong>{s.modelLabel} :</strong>{" "}
              <span className="mono">{s.experiments[experiment].formula}</span>
            </div>
            <div className="small mut">
              <strong>{s.limitsLabel}</strong>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {s.experiments[experiment].limits.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>

        <div className="stack">
          <Panel
            title={s.experiments[experiment].title}
            notch
            action={
              <div className="row">
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => setParams({ ...DEFAULTS[experiment] })}
                >
                  <Icon name="refresh" size={14} /> {d.actions.reset}
                </button>
                <button type="button" className="btn btn--sm" onClick={handleExportCsv} disabled={!result}>
                  <Icon name="download" size={14} /> CSV
                </button>
                <button type="button" className="btn btn--sm" onClick={handleExportJson} disabled={!result}>
                  <Icon name="download" size={14} /> JSON
                </button>
              </div>
            }
          >
            <div className="phy-controls" style={{ marginBottom: 14 }}>
              {experiment === "free-fall" && (
                <>
                  <div className="phy-field">
                    <label htmlFor="phy-h" className="small mut">
                      {s.heightLabel} : <span className="mono">{params.height} m</span>
                    </label>
                    <input
                      id="phy-h"
                      type="range"
                      min={1}
                      max={100}
                      step={1}
                      value={params.height}
                      onChange={(e) => set("height", Number(e.target.value))}
                    />
                  </div>
                  <div className="phy-field">
                    <label htmlFor="phy-h-u" className="small mut">
                      {s.heightUncertaintyLabel} :{" "}
                      <span className="mono">± {params.heightUncertainty.toFixed(2)} m</span>
                    </label>
                    <input
                      id="phy-h-u"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={params.heightUncertainty}
                      onChange={(e) => set("heightUncertainty", Number(e.target.value))}
                    />
                  </div>
                  <div className="phy-field">
                    <label htmlFor="phy-v0" className="small mut">
                      {s.initialSpeedLabel} : <span className="mono">{params.initialSpeed} m/s</span>
                    </label>
                    <input
                      id="phy-v0"
                      type="range"
                      min={-10}
                      max={20}
                      step={1}
                      value={params.initialSpeed}
                      onChange={(e) => set("initialSpeed", Number(e.target.value))}
                    />
                  </div>
                </>
              )}

              {experiment === "projectile" && (
                <>
                  <div className="phy-field">
                    <label htmlFor="phy-vl" className="small mut">
                      {s.launchSpeedLabel} : <span className="mono">{params.launchSpeed} m/s</span>
                    </label>
                    <input
                      id="phy-vl"
                      type="range"
                      min={1}
                      max={60}
                      step={1}
                      value={params.launchSpeed}
                      onChange={(e) => set("launchSpeed", Number(e.target.value))}
                    />
                  </div>
                  <div className="phy-field">
                    <label htmlFor="phy-ang" className="small mut">
                      {s.launchAngleLabel} : <span className="mono">{params.launchAngleDeg}°</span>
                    </label>
                    <input
                      id="phy-ang"
                      type="range"
                      min={1}
                      max={89}
                      step={1}
                      value={params.launchAngleDeg}
                      onChange={(e) => set("launchAngleDeg", Number(e.target.value))}
                    />
                  </div>
                </>
              )}

              {experiment === "pendulum" && (
                <>
                  <div className="phy-field">
                    <label htmlFor="phy-l" className="small mut">
                      {s.lengthLabel} : <span className="mono">{params.length.toFixed(2)} m</span>
                    </label>
                    <input
                      id="phy-l"
                      type="range"
                      min={0.1}
                      max={5}
                      step={0.05}
                      value={params.length}
                      onChange={(e) => set("length", Number(e.target.value))}
                    />
                  </div>
                  <div className="phy-field">
                    <label htmlFor="phy-amp" className="small mut">
                      {s.amplitudeLabel} : <span className="mono">{params.amplitudeDeg}°</span>
                    </label>
                    <input
                      id="phy-amp"
                      type="range"
                      min={1}
                      max={45}
                      step={1}
                      value={params.amplitudeDeg}
                      onChange={(e) => set("amplitudeDeg", Number(e.target.value))}
                    />
                  </div>
                  <div className="phy-field">
                    <label htmlFor="phy-l-u" className="small mut">
                      {s.lengthUncertaintyLabel} :{" "}
                      <span className="mono">± {params.lengthUncertainty.toFixed(3)} m</span>
                    </label>
                    <input
                      id="phy-l-u"
                      type="range"
                      min={0}
                      max={0.1}
                      step={0.001}
                      value={params.lengthUncertainty}
                      onChange={(e) => set("lengthUncertainty", Number(e.target.value))}
                    />
                  </div>
                </>
              )}

              <div className="phy-field">
                <label htmlFor="phy-g" className="small mut">
                  {s.gravityLabel} : <span className="mono">{params.gravity.toFixed(2)} m/s²</span>
                </label>
                <input
                  id="phy-g"
                  type="range"
                  min={1.6}
                  max={24.8}
                  step={0.01}
                  value={params.gravity}
                  onChange={(e) => set("gravity", Number(e.target.value))}
                />
                <span className="mut small">{s.gravityHint}</span>
              </div>
            </div>

            {error && <Notice kind="warn">{error}</Notice>}

            {result && (
              <div className="stack">
                <div className="phy-metrics">
                  {metrics.map((m) => (
                    <div key={m.label} className="phy-metric">
                      <span className="small mut">{m.label}</span>
                      <div className="mono" style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                        {m.text}
                      </div>
                    </div>
                  ))}
                </div>

                {result.experiment === "pendulum" && result.pendulumLinearizationError !== undefined && (
                  <p className="small mut" style={{ margin: 0 }}>
                    {s.linearizationPrefix}{" "}
                    <span className="mono">{(result.pendulumLinearizationError * 100).toFixed(2)} %</span>{" "}
                    {s.linearizationSuffix}
                  </p>
                )}

                <div className="phy-chart-box">
                  {experiment === "projectile" ? (
                    <TrajectoryChart points={result.trajectory} label={s.trajectoryAria} />
                  ) : (
                    <SeriesChart
                      series={result.experiment === "free-fall" ? asAltitudeSeries(result.trajectory) : result.trajectory}
                      label={experiment === "free-fall" ? s.altitudeAria : s.pendulumAria}
                      yUnit="m"
                      yLabel={experiment === "free-fall" ? s.altitudeAxis : s.xAxis}
                    />
                  )}
                  <span className="small mut">{s.simulatedLabel}</span>
                </div>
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
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => void handleSaveReport()}
                disabled={!result}
              >
                <Icon name="folder" size={14} /> {s.saveReportAction}
              </button>
            }
          >
            <label htmlFor="phy-obs" className="sr-only">
              {s.observationsTitle}
            </label>
            <textarea
              id="phy-obs"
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
