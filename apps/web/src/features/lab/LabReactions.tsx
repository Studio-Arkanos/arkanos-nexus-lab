/**
 * Onglet « Réactions & animations » : réactions modélisées, animation de la verrerie,
 * courbe de titrage, échelle de pH, schéma de transfert d'électrons et export du compte rendu.
 */
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Notice, Panel, StatusBadge } from "@/components/ui";
import { useDict } from "@/i18n";
import { VESSELS, type LabOutput } from "@nexus-lab/wetlab-engine";
import { ElectronTransferDiagram, PhScale, TitrationChart } from "./LabCharts";
import { LabBench, type BenchSpecies } from "./LabBench";

interface Props {
  output: LabOutput | null;
  species: BenchSpecies[];
  tools: string[];
  playing: boolean;
  onTogglePlay: () => void;
  frameIndex: number;
  onFrameChange: (index: number) => void;
}

const REDOX_EQUATION = "Fe (s) + Cu^2+ -> Fe^2+ + Cu (s)";

export function LabReactions({ output, species, tools, playing, onTogglePlay, frameIndex, onFrameChange }: Props) {
  const d = useDict();
  const t = d.lab.reactions;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  const frames = output?.animation ?? [];
  const safeIndex = frames.length > 0 ? Math.min(frameIndex, frames.length - 1) : 0;
  const frame = frames[safeIndex] ?? null;
  const ph = useMemo(() => {
    const m = output?.metrics.find((x) => x.labelFr === "pH du mélange");
    return m ? Number(m.value) : null;
  }, [output]);

  const hasRedox = output?.reactions.some((r) => r.id === "redox-fe-cu2") ?? false;

  if (!output) {
    return (
      <Notice kind="info">
        Préparez un mélange sur la paillasse pour voir les réactions, les animations et les courbes.
      </Notice>
    );
  }

  return (
    <div className="stack">
      <Panel
        title={t.animationTitle}
        notch
        action={
          <div className="row">
            <button type="button" className="btn btn--sm" onClick={onTogglePlay} disabled={reduceMotion}>
              <Icon name={playing ? "pause" : "play"} size={14} /> {playing ? t.pause : t.play}
            </button>
            <button type="button" className="btn btn--sm" onClick={() => onFrameChange(0)}>
              <Icon name="refresh" size={14} /> {t.restart}
            </button>
          </div>
        }
      >
        <div className="lab-anim">
          <LabBench
            vessel={VESSELS.find((v) => v.id === output.vesselId) ?? VESSELS[0]!}
            frame={frame}
            colorHex={output.solution.colorHex}
            colorLabelFr={output.solution.colorLabelFr}
            turbidity={output.solution.turbidity}
            species={species}
            tools={tools}
            temperatureC={Number(output.metrics.find((m) => m.labelFr === "Température simulée")?.value ?? 25)}
            ph={ph}
          />
          <div className="lab-anim__side">
            <label htmlFor="lab-frame" className="small mut">
              {t.frame} {safeIndex + 1} / {frames.length}
            </label>
            <input
              id="lab-frame"
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              step={1}
              value={safeIndex}
              onChange={(e) => onFrameChange(Number(e.target.value))}
            />
            <p className="small" style={{ marginTop: 8 }}>
              <strong>{t.caption} :</strong> {frame?.captionFr ?? "—"}
            </p>
            <dl className="lab-anim__metrics small">
              <div>
                <dt>{d.lab.bench.fillLevel}</dt>
                <dd className="mono">{Math.round((frame?.fillLevel ?? 0) * 100)} %</dd>
              </div>
              <div>
                <dt>{d.lab.readings.color}</dt>
                <dd>
                  <span className="lab-swatch" style={{ background: output.solution.colorHex }} /> {output.solution.colorLabelFr}
                </dd>
              </div>
              <div>
                <dt>{d.lab.readings.bubbling}</dt>
                <dd>{output.solution.bubbling ? "CO₂ (simulé)" : "—"}</dd>
              </div>
              <div>
                <dt>{d.lab.readings.precipitates}</dt>
                <dd>
                  {output.reactions.length === 0
                    ? d.lab.readings.noPrecipitate
                    : output.solution.turbidity > 0.02
                      ? `${Math.round(output.solution.turbidity * 100)} %`
                      : d.lab.readings.noPrecipitate}
                </dd>
              </div>
            </dl>
            {reduceMotion && <p className="small mut">{t.reduceMotion}</p>}
          </div>
        </div>
      </Panel>

      <Panel title={t.title}>
        {output.reactions.length === 0 ? (
          <p className="small mut" style={{ margin: 0 }}>
            {t.none}
          </p>
        ) : (
          <ul className="lab-reaction-list">
            {output.reactions.map((r) => (
              <li key={r.id}>
                <div className="row between">
                  <strong>{r.titleFr}</strong>
                  <span className="badge badge--cy">
                    {t.converted} : {r.convertedPercent} %
                  </span>
                </div>
                <div className="lab-reaction-eq mono">{r.equation}</div>
                <div className="small">
                  <strong>{t.drivingForce} :</strong> {r.drivingForceFr}
                </div>
                <div className="small mut">
                  <strong>{t.limits} :</strong> {r.noteFr}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {hasRedox && (
        <Panel title="Schéma de transfert d'électrons">
          <ElectronTransferDiagram active={!reduceMotion} />
          <p className="small mut mono" style={{ margin: 0 }}>
            {REDOX_EQUATION}
          </p>
        </Panel>
      )}

      <div className="grid-2">
        <Panel title={t.titrationTitle}>
          <TitrationChart output={output} />
          <div className="row small" style={{ marginTop: 6 }}>
            <span>
              <span className="lab-legend lab-legend--ph" /> {t.curveLegendPh}
            </span>
            <span>
              <span className="lab-legend lab-legend--cond" /> {t.curveLegendConductivity}
            </span>
          </div>
          <p className="small" style={{ marginTop: 8 }}>
            {output.equivalenceMl === null
              ? t.noEquivalence
              : `${t.equivalence} : ${output.equivalenceMl.toFixed(1)} mL`}
          </p>
        </Panel>

        <Panel title="Échelle de pH">
          {ph === null ? (
            <p className="small mut">pH indisponible.</p>
          ) : (
            <>
              <PhScale ph={ph} />
              <ul className="lab-metric-list">
                {output.metrics
                  .filter((m) => ["pH du mélange", "Conductivité", "Température simulée", "Volume total"].includes(m.labelFr))
                  .map((m) => (
                    <li key={m.labelFr}>
                      <span>{m.labelFr}</span>
                      <span className="mono">
                        {typeof m.value === "number" ? m.value : String(m.value)} {m.unit}
                      </span>
                      <StatusBadge status={m.status} />
                    </li>
                  ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <Panel title="Compte rendu du mélange">
        <p className="small">{output.summaryFr}</p>
        <Notice kind="warn">{output.safetyNoticeFr}</Notice>
        {output.warningsFr.length > 0 && (
          <ul className="small" style={{ marginTop: 8 }}>
            {output.warningsFr.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
