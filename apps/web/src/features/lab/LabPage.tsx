/**
 * Module « Labo de chimie » — paillasse virtuelle complète.
 *
 * Sept onglets partagent un même état scientifique :
 *  1. `bench` : verrerie, instruments, versements, mesures ;
 *  2. `reactions` : réactions, animation de la verrerie, courbes et schémas ;
 *  3. `builder` : atelier de composition (formule brute) ;
 *  4. `structure` : éditeur de structure connectée (atomes + liaisons) ;
 *  5. `organisms` : effet d'un échantillon sur organismes modèles ;
 *  6. `blood` : prélèvement modèle (globules, plaquettes, leucocytes, plasma) animé ;
 *  7. `atlas` : familles de molécules, verrerie et instruments.
 *
 * Tous les calculs passent par le moteur `wetlab-simulator` (L1) exécuté localement : les
 * résultats portent des métadonnées complètes (méthode, hypothèses, limites, empreinte d'entrée).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Badge, Notice, Panel, StatusBadge, downloadText, useToast } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { labReportsStore } from "@/storage/labReports";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import {
  ANIMATION_FPS,
  INDICATORS,
  LAB_EXPERIMENTS,
  SPECIES,
  VESSELS,
  labToCsv,
  type BloodResult,
  type LabInput,
  type LabMoleculeDraft,
  type LabOutput,
  type LabStep,
  type LabToolId,
  type ModelOrganismId,
  type VesselId,
} from "@nexus-lab/wetlab-engine";
import { runWetLabExperimentWithMolecule } from "@/scientific/wetLabClient";
import { LabControls, type PendingAdd } from "./LabControls";
import { LabReactions } from "./LabReactions";
import { LabMoleculeBuilder } from "./LabMoleculeBuilder";
import { LabOrganisms } from "./LabOrganisms";
import { LabAtlas } from "./LabAtlas";
import { LabStructureEditor } from "./LabStructureEditor";
import { LabBloodTest } from "./LabBloodTest";
import { PhScale } from "./LabCharts";
import { AtomChip, type BenchSpecies } from "./LabBench";
import "./lab.css";

type LabTab = "bench" | "reactions" | "builder" | "structure" | "organisms" | "blood" | "atlas";

const DEFAULT_STEPS: LabStep[] = [
  { kind: "add", speciesId: "eau", volumeMl: 40 },
  { kind: "add", speciesId: "acide-acetique", volumeMl: 20, concentrationMPerL: 0.1 },
  { kind: "add", speciesId: "indicateur-bbt", volumeMl: 1, concentrationMPerL: 0.01 },
];

const DEFAULT_TOOLS: LabToolId[] = ["phmetre", "thermometre", "conductimetre", "agitateur"];

export default function LabPage() {
  const d = useDict();
  const s = d.lab;
  const toast = useToast();

  const [tab, setTab] = useState<LabTab>("bench");
  const [vesselId, setVesselId] = useState<VesselId>("becher");
  const [tools, setTools] = useState<LabToolId[]>(DEFAULT_TOOLS);
  const [temperatureC, setTemperatureC] = useState(25);
  const [steps, setSteps] = useState<LabStep[]>(DEFAULT_STEPS);
  const [moleculeAtoms, setMoleculeAtoms] = useState<Record<string, number>>({ C: 2, H: 6, O: 1 });
  const [organismId, setOrganismId] = useState<ModelOrganismId | null>(null);

  const [output, setOutput] = useState<LabOutput | null>(null);
  const [meta, setMeta] = useState<CalculationMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  const input: LabInput = useMemo(
    () => ({
      vesselId,
      steps,
      tools,
      targetTemperatureC: temperatureC,
      ...(organismId ? { modelOrganismId: organismId } : {}),
    }),
    [vesselId, steps, tools, temperatureC, organismId],
  );

  // Recalcul automatique (moteur pur, ≈ 1 ms) à chaque modification de la paillasse.
  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    void (async () => {
      const res = await runWetLabExperimentWithMolecule(input, tab === "builder" || steps.length > 0 ? moleculeAtoms : undefined);
      if (controller.signal.aborted) return;
      setRunning(false);
      setMeta(res.metadata);
      if (res.ok) {
        setOutput(res.value);
        setError(null);
        setFrameIndex((i) => Math.min(i, res.value.animation.length - 1));
      } else {
        setError(res.error);
      }
    })();
    return () => controller.abort();
  }, [input, moleculeAtoms, tab, steps.length]);

  // Lecture de l'animation (déterministe : la séquence est fournie par le moteur).
  useEffect(() => {
    if (!playing || !output) return;
    const total = output.animation.length;
    const id = window.setInterval(() => {
      setFrameIndex((i) => {
        if (i + 1 >= total) {
          window.clearInterval(id);
          setPlaying(false);
          return total - 1;
        }
        return i + 1;
      });
    }, 1000 / ANIMATION_FPS);
    return () => window.clearInterval(id);
  }, [playing, output]);

  const vessel = VESSELS.find((v) => v.id === vesselId) ?? VESSELS[0]!;

  const species: BenchSpecies[] = useMemo(() => {
    const byId = new Map<string, BenchSpecies>();
    for (const step of steps) {
      const sp = SPECIES.find((x) => x.id === step.speciesId);
      if (!sp) continue;
      const entry = byId.get(sp.id) ?? {
        speciesId: sp.id,
        formula: sp.formula,
        symbol: sp.formula.slice(0, 1),
        mol: 0,
      };
      entry.mol += step.massG ? step.massG / (sp.molarMassGPerMol ?? 1) : (step.volumeMl / 1000) * (step.concentrationMPerL ?? 1);
      byId.set(sp.id, entry);
    }
    return [...byId.values()];
  }, [steps]);

  function handleAdd(add: PendingAdd) {
    setSteps((prev) => [...prev, { kind: "add", ...add }]);
    toast.push(s.bench.added, "ok");
  }

  function handleRemove(index: number) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  function handleClear() {
    setSteps([]);
    toast.push(s.bench.cleared, "info");
  }

  function loadExperiment(id: string) {
    const exp = LAB_EXPERIMENTS.find((e) => e.id === id);
    if (!exp) return;
    const next: LabStep[] = [];
    for (const speciesId of exp.speciesIds) {
      const sp = SPECIES.find((x) => x.id === speciesId);
      if (!sp) continue;
      if (sp.state === "solid") next.push({ kind: "add", speciesId, volumeMl: 0, massG: 1, concentrationMPerL: 0 });
      else next.push({ kind: "add", speciesId, volumeMl: speciesId === "eau" ? 40 : 20, concentrationMPerL: 0.1 });
    }
    setSteps(next);
    setTab("bench");
    toast.push(`Protocole « ${exp.titleFr} » chargé (${next.length} ajouts).`, "ok");
  }

  async function saveReport() {
    if (!output) return;
    const saved = await labReportsStore.save({
      kind: "virtual-lab",
      title: `${s.title} — ${vessel.labelFr}`,
      summary: output.summaryFr.slice(0, 320),
      observations: output.reactions.map((r) => `${r.equation} (${r.convertedPercent} %)`).join(" · "),
      engineId: meta?.engine ?? "wetlab-simulator",
      engineVersion: meta?.engineVersion ?? "1.1.0",
    });
    if (saved) toast.push(s.reactions.savedReport, "ok");
  }

  async function saveMoleculeReport(draft: LabMoleculeDraft) {
    const saved = await labReportsStore.save({
      kind: "virtual-lab",
      title: `Composé ${draft.formula} (${draft.compoundCode})`,
      summary: `${draft.proposedNameFr} — masse molaire ${draft.molarMassGPerMol ?? "indisponible"} g/mol ; familles : ${
        draft.families.map((f) => f.nameFr).join(", ") || "non déterminées"
      }.`,
      observations: draft.properties.map((p) => `${p.labelFr} = ${p.value} ${p.unit}`).join(" · "),
      engineId: meta?.engine ?? "wetlab-simulator",
      engineVersion: meta?.engineVersion ?? "1.1.0",
    });
    if (saved) toast.push(s.builder.savedToJournal, "ok");
  }

  async function saveOrganismReport(result: NonNullable<LabOutput["organism"]>) {
    const saved = await labReportsStore.save({
      kind: "biolab",
      title: `Organisme modèle — ${result.organismNameFr}`,
      summary: `${result.observableFr} : référence ${result.baseline} → observé ${result.observed} ${result.unit} (${result.effectFr}).`,
      observations: result.explanationFr,
      engineId: meta?.engine ?? "wetlab-simulator",
      engineVersion: meta?.engineVersion ?? "1.1.0",
    });
    if (saved) toast.push(s.reactions.savedReport, "ok");
  }

  async function saveBloodReport(result: BloodResult) {
    const saved = await labReportsStore.save({
      kind: "biolab",
      title: `Prélèvement modèle — perturbation ${result.disturbanceIndex}/100`,
      summary: `pH plasmatique ${result.plasmaPh} · bicarbonates ${result.bicarbonateRemaining} mmol/L. ${result.components
        .map((c) => `${c.nameFr} : ${c.observed} (${c.deltaPercent > 0 ? "+" : ""}${c.deltaPercent} %)`)
        .join(" · ")}.`,
      observations: result.driversFr.join(" ; "),
      engineId: meta?.engine ?? "wetlab-simulator",
      engineVersion: meta?.engineVersion ?? "1.1.0",
    });
    if (saved) toast.push(s.reactions.savedReport, "ok");
  }

  const ph = output ? Number(output.metrics.find((m) => m.labelFr === "pH du mélange")?.value ?? NaN) : NaN;
  const fillPercent = output ? Math.round((output.solution.volumeMl / vessel.capacityMl) * 100) : 0;

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{s.kicker}</div>
          <h1>{s.title}</h1>
          <p>{s.subtitle}</p>
        </div>
        <div className="row">
          <Badge tone="ok">{d.status.available}</Badge>
          <Badge tone="cy">L1</Badge>
          {running && <Badge tone="am">{d.status.loading}</Badge>}
        </div>
      </header>

      <div style={{ marginBottom: 14 }}>
        <Notice kind="warn">{s.safetyBanner}</Notice>
      </div>

      <div className="lab-tabs" role="tablist" aria-label={s.title}>
        {(
          [
            ["bench", "beaker", s.tabs.bench],
            ["reactions", "flask", s.tabs.reactions],
            ["builder", "molecule", s.tabs.builder],
            ["structure", "link", s.tabs.structure],
            ["organisms", "dna", s.tabs.organisms],
            ["blood", "cell", s.tabs.blood],
            ["atlas", "book", s.tabs.atlas],
          ] as Array<[LabTab, "beaker" | "flask" | "molecule" | "link" | "dna" | "cell" | "book", string]>
        ).map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className="lab-tab"
            onClick={() => setTab(id)}
          >
            <Icon name={icon} size={17} /> {label}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ marginBottom: 12 }}>
          <Notice kind="error">{error}</Notice>
        </div>
      )}

      {tab === "bench" && (
        <div className="lab-bench-layout">
          <LabControls
            vesselId={vesselId}
            onVesselChange={setVesselId}
            tools={tools}
            onToolsChange={setTools}
            temperatureC={temperatureC}
            onTemperatureChange={setTemperatureC}
            steps={steps}
            onAdd={handleAdd}
            onRemoveStep={handleRemove}
            onClear={handleClear}
          />

          <div className="stack">
            <Panel
              title={vessel.labelFr}
              notch
              action={
                <div className="row">
                  <span className="mono small">
                    {output ? `${fmtNumber(output.solution.volumeMl, 1)} / ${vessel.capacityMl} mL` : `0 / ${vessel.capacityMl} mL`}
                  </span>
                  <Badge tone={fillPercent > 100 ? "mg" : fillPercent > 85 ? "am" : "ok"}>{fillPercent} %</Badge>
                </div>
              }
            >
              <div className="lab-fillbar" aria-hidden="true">
                <span style={{ width: `${Math.min(100, fillPercent)}%`, background: output?.solution.colorHex ?? "#35e0ff" }} />
              </div>
              {output && output.warningsFr.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <Notice kind="warn">
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {output.warningsFr.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </Notice>
                </div>
              )}

              <div className="lab-metrics" style={{ marginTop: 12 }}>
                {output?.metrics
                  .filter((m) => !["Lecture pH-mètre", "Lecture conductimètre", "Lecture thermomètre"].includes(m.labelFr))
                  .map((m) => (
                    <div key={m.labelFr} className="lab-metric">
                      <span className="lab-metric__label">{m.labelFr}</span>
                      <span className="lab-metric__value mono">
                        {typeof m.value === "number" ? fmtNumber(m.value, 3) : String(m.value)}{" "}
                        <span className="mut small">{m.unit}</span>
                      </span>
                      <StatusBadge status={m.status} />
                    </div>
                  ))}
              </div>

              {!Number.isNaN(ph) && (
                <div style={{ marginTop: 14 }}>
                  <PhScale ph={ph} />
                </div>
              )}

              {output && output.solution.amountsMolMmol && Object.keys(output.solution.amountsMolMmol).length > 0 && (
                <>
                  <h4 className="kicker" style={{ marginTop: 14 }}>
                    Bilan de matière (mmol)
                  </h4>
                  <ul className="lab-balance">
                    {Object.entries(output.solution.amountsMolMmol).map(([id, mmol]) => {
                      const sp = SPECIES.find((x) => x.id === id);
                      return (
                        <li key={id}>
                          <AtomChip symbol={(sp?.formula ?? id).replace(/[0-9^+\-·]/g, "").slice(0, 2)} />
                          <span>{sp?.labelFr ?? id}</span>
                          <span className="mono">{fmtNumber(mmol, 3)} mmol</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {output && (
                <div className="lab-charge small mut">
                  {d.lab.readings.chargeBalance} : {d.lab.readings.cations}{" "}
                  <span className="mono">{fmtNumber(output.chargeBalance.cationsEqPerL, 3)}</span> eq/L ·{" "}
                  {d.lab.readings.anions}{" "}
                  <span className="mono">{fmtNumber(output.chargeBalance.anionsEqPerL, 3)}</span> eq/L —{" "}
                  {Math.abs(output.chargeBalance.cationsEqPerL - output.chargeBalance.anionsEqPerL) < 0.02
                    ? "électroneutralité vérifiée"
                    : "écart lié au caractère amphotère de l'eau"}
                </div>
              )}

              <div className="row" style={{ marginTop: 14 }}>
                <button type="button" className="btn btn--sm" onClick={() => void saveReport()} disabled={!output}>
                  <Icon name="download" size={14} /> {s.reactions.saveReport}
                </button>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => output && downloadText("nexus-lab-melange.csv", labToCsv(output), "text/csv")}
                  disabled={!output}
                >
                  <Icon name="download" size={14} /> {s.reactions.exportCsv}
                </button>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() =>
                    output &&
                    downloadText(
                      "nexus-lab-melange.json",
                      JSON.stringify({ input, output, metadata: meta }, null, 2),
                      "application/json",
                    )
                  }
                  disabled={!output}
                >
                  <Icon name="download" size={14} /> {s.reactions.exportJson}
                </button>
              </div>
              {meta && (
                <div style={{ marginTop: 10 }}>
                  <CalculationMeta meta={meta} />
                </div>
              )}
            </Panel>

            <Panel title="Protocoles pédagogiques prêts à charger">
              <div className="lab-experiments">
                {LAB_EXPERIMENTS.map((exp) => (
                  <button key={exp.id} type="button" className="lab-experiment-btn" onClick={() => loadExperiment(exp.id)}>
                    <strong>{exp.titleFr}</strong>
                    <span className="small mut">{exp.subtitleFr}</span>
                    <span className="small mono">{exp.levelFr}</span>
                  </button>
                ))}
              </div>
            </Panel>

            <Panel title="Indicateurs colorés disponibles">
              <ul className="lab-indicator-list">
                {INDICATORS.map((ind) => {
                  const sp = SPECIES.find((x) => x.id === ind.speciesId);
                  return (
                    <li key={ind.speciesId}>
                      <span className="lab-indicator-swatch" style={{ background: `linear-gradient(90deg, ${ind.acidColor}, ${ind.midColor}, ${ind.baseColor})` }} />
                      <div>
                        <strong>{ind.labelFr}</strong>
                        <span className="small mut" style={{ display: "block" }}>
                          Zone de virage {ind.range[0]} – {ind.range[1]} · {sp?.formula}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </div>
        </div>
      )}

      {tab === "reactions" && (
        <LabReactions
          output={output}
          species={species}
          tools={tools}
          playing={playing}
          onTogglePlay={() => {
            setFrameIndex(0);
            setPlaying((p) => !p);
          }}
          frameIndex={frameIndex}
          onFrameChange={(i) => {
            setPlaying(false);
            setFrameIndex(i);
          }}
        />
      )}

      {tab === "builder" && (
        <LabMoleculeBuilder onMoleculeChange={setMoleculeAtoms} onSaveReport={(draft) => void saveMoleculeReport(draft)} />
      )}

      {tab === "structure" && (
        <LabStructureEditor onMoleculeChange={setMoleculeAtoms} onSaveReport={(draft) => void saveMoleculeReport(draft)} />
      )}

      {tab === "blood" && <LabBloodTest output={output} onSaveReport={(r: BloodResult) => void saveBloodReport(r)} />}

      {tab === "organisms" && (
        <LabOrganisms
          output={output}
          organismId={organismId}
          onOrganismChange={(id) => setOrganismId(id)}
          onSaveReport={(r) => void saveOrganismReport(r)}
        />
      )}

      {tab === "atlas" && <LabAtlas />}
    </div>
  );
}
