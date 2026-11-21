/**
 * Contrôles de la paillasse : choix de la verrerie, des instruments, sélection et versement
 * des espèces, protocole en cours, température de consigne.
 *
 * Composant « présentationnel » : tout l'état et les effets restent dans `LabPage`.
 */
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge } from "@/components/ui";
import { useDict } from "@/i18n";
import {
  LAB_TOOLS,
  POURABLE_SPECIES_IDS,
  SPECIES,
  VESSELS,
  type LabSpeciesSpec,
  type LabStep,
  type LabToolId,
  type VesselId,
} from "@nexus-lab/wetlab-engine";
import { AtomChip } from "./LabBench";

export interface PendingAdd {
  speciesId: string;
  volumeMl: number;
  massG: number;
  concentrationMPerL: number;
}

interface Props {
  vesselId: VesselId;
  onVesselChange: (id: VesselId) => void;
  tools: LabToolId[];
  onToolsChange: (tools: LabToolId[]) => void;
  temperatureC: number;
  onTemperatureChange: (t: number) => void;
  steps: LabStep[];
  onAdd: (add: PendingAdd) => void;
  onRemoveStep: (index: number) => void;
  onClear: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  acid: "Acide",
  base: "Base",
  salt: "Sel / ionique",
  solvent: "Solvant",
  indicator: "Indicateur",
  organic: "Organique",
  gas: "Gaz",
  metal: "Métal",
};

export function LabControls({
  vesselId,
  onVesselChange,
  tools,
  onToolsChange,
  temperatureC,
  onTemperatureChange,
  steps,
  onAdd,
  onRemoveStep,
  onClear,
}: Props) {
  const d = useDict();
  const t = d.lab.bench;
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>("eau");
  const [volumeMl, setVolumeMl] = useState(20);
  const [massG, setMassG] = useState(1);
  const [concentration, setConcentration] = useState(0.1);

  const vessel = VESSELS.find((v) => v.id === vesselId) ?? VESSELS[0]!;

  const available = useMemo(() => SPECIES.filter((s) => POURABLE_SPECIES_IDS.includes(s.id)), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return available;
    return available.filter(
      (s) =>
        s.labelFr.toLowerCase().includes(q) ||
        s.formula.toLowerCase().includes(q) ||
        s.id.includes(q) ||
        (ROLE_LABELS[s.role] ?? "").toLowerCase().includes(q),
    );
  }, [available, query]);

  const selected: LabSpeciesSpec | undefined = available.find((s) => s.id === selectedId);
  const isSolid = selected?.state === "solid";

  function submit() {
    if (!selected) return;
    onAdd({
      speciesId: selected.id,
      volumeMl: isSolid ? 0 : volumeMl,
      massG: isSolid ? massG : 0,
      concentrationMPerL: isSolid ? 0 : concentration,
    });
  }

  function toggleTool(id: LabToolId) {
    onToolsChange(tools.includes(id) ? tools.filter((x) => x !== id) : [...tools, id]);
  }

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel__title">
          <h3>{t.vesselLabel}</h3>
          <Badge tone="cy">{vessel.capacityMl} mL</Badge>
        </div>
        <div className="lab-vessels" role="radiogroup" aria-label={t.vesselLabel}>
          {VESSELS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={v.id === vesselId}
              className={`lab-vessel-btn ${v.id === vesselId ? "lab-vessel-btn--on" : ""}`}
              onClick={() => onVesselChange(v.id)}
              title={v.usageFr}
            >
              <Icon name="beaker" size={16} /> {v.labelFr}
            </button>
          ))}
        </div>
        <p className="small mut" style={{ marginTop: 8, marginBottom: 0 }}>
          {vessel.usageFr} — {t.capacity} {vessel.capacityMl} mL, lecture à ±{vessel.graduationMl} mL.
        </p>
      </section>

      <section className="panel">
        <div className="panel__title">
          <h3>{t.toolLabel}</h3>
        </div>
        <div className="lab-tools" role="group" aria-label={t.toolLabel}>
          {LAB_TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              aria-pressed={tools.includes(tool.id)}
              className={`chip ${tools.includes(tool.id) ? "chip--on" : ""}`}
              onClick={() => toggleTool(tool.id)}
              title={`${tool.usageFr} (${tool.unit})`}
            >
              <Icon name={tool.icon === "beaker" ? "beaker" : tool.icon === "drop" ? "drop" : tool.icon === "gauge" ? "gauge" : tool.icon === "wave" ? "wave" : tool.icon === "flame" ? "flame" : tool.icon === "refresh" ? "refresh" : "ruler"} size={14} />
              {tool.labelFr}
            </button>
          ))}
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="lab-temp">
            {t.temperatureLabel} : <span className="mono">{temperatureC} °C</span>
          </label>
          <input
            id="lab-temp"
            type="range"
            min={-5}
            max={90}
            step={1}
            value={temperatureC}
            onChange={(e) => onTemperatureChange(Number(e.target.value))}
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel__title">
          <h3>{t.speciesLabel}</h3>
          <Badge>{available.length}</Badge>
        </div>
        <div className="field" style={{ marginBottom: 8 }}>
          <label htmlFor="lab-search" className="sr-only">
            {t.speciesSearch}
          </label>
          <input
            id="lab-search"
            type="search"
            className="input"
            placeholder={t.speciesSearch}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ul className="lab-species-list" role="list">
          {filtered.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={s.id === selectedId}
                className={`lab-species-btn ${s.id === selectedId ? "lab-species-btn--on" : ""}`}
                onClick={() => setSelectedId(s.id)}
                title={s.noteFr}
              >
                <span className="lab-species-btn__formula">
                  <AtomChip symbol={s.formula.replace(/[0-9^+\-·]/g, "").slice(0, 2) || s.formula.slice(0, 1)} />
                  <span className="mono">{s.formula}</span>
                </span>
                <span className="lab-species-btn__label">{s.labelFr}</span>
                <span className="badge">{ROLE_LABELS[s.role] ?? s.role}</span>
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="mut small">{d.status.noResults}</li>}
        </ul>

        {selected && (
          <div className="stack" style={{ marginTop: 12, gap: 8 }}>
            {!isSolid ? (
              <>
                <div className="field">
                  <label htmlFor="lab-volume">
                    {t.addVolume} : <span className="mono">{volumeMl} mL</span>
                  </label>
                  <input
                    id="lab-volume"
                    type="range"
                    min={1}
                    max={200}
                    step={1}
                    value={volumeMl}
                    onChange={(e) => setVolumeMl(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="lab-conc">
                    {t.concentration} : <span className="mono">{concentration} mol/L</span>
                  </label>
                  <input
                    id="lab-conc"
                    type="range"
                    min={0.01}
                    max={2}
                    step={0.01}
                    value={concentration}
                    onChange={(e) => setConcentration(Number(e.target.value))}
                  />
                </div>
              </>
            ) : (
              <div className="field">
                <label htmlFor="lab-mass">
                  {t.addMass} : <span className="mono">{massG.toFixed(2)} g</span>
                </label>
                <input
                  id="lab-mass"
                  type="range"
                  min={0.05}
                  max={20}
                  step={0.05}
                  value={massG}
                  onChange={(e) => setMassG(Number(e.target.value))}
                />
              </div>
            )}
            <button type="button" className="btn btn--primary" onClick={submit}>
              <Icon name={isSolid ? "target" : "drop"} size={16} /> {isSolid ? t.weighAction : t.addAction}
            </button>
            <p className="small mut" style={{ margin: 0 }}>
              {selected.noteFr}
            </p>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">
          <h3>{t.sequenceTitle}</h3>
          <button type="button" className="btn btn--sm" onClick={onClear} disabled={steps.length === 0}>
            <Icon name="trash" size={14} /> {t.clearAction}
          </button>
        </div>
        {steps.length === 0 ? (
          <p className="small mut" style={{ margin: 0 }}>
            {t.sequenceEmpty}
          </p>
        ) : (
          <ol className="lab-sequence" data-testid="lab-sequence">
            {steps.map((step, i) => {
              const s = SPECIES.find((sp) => sp.id === step.speciesId);
              return (
                <li key={`${step.speciesId}-${i}`}>
                  <span className="mono small">{i + 1}.</span>
                  <span className="lab-sequence__label">
                    {s?.labelFr ?? step.speciesId}
                    <span className="mut small">
                      {" "}
                      — {step.massG ? `${step.massG.toFixed(2)} g` : `${step.volumeMl} mL`}
                      {!step.massG && step.concentrationMPerL ? ` · ${step.concentrationMPerL} mol/L` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn btn--icon btn--sm"
                    aria-label={`${t.removeStep} : ${s?.labelFr ?? step.speciesId}`}
                    onClick={() => onRemoveStep(i)}
                  >
                    <Icon name="x" size={14} />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        <p className="small mut" style={{ marginTop: 8, marginBottom: 0 }}>
          {t.autoCompute}
        </p>
      </section>
    </div>
  );
}
