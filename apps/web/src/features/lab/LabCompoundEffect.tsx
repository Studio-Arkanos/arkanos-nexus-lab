/**
 * Zone de test d'effet : un composé assemblé (identité chimique publique) est exposé à un
 * organisme modèle puis à un prélèvement modèle.
 *
 * Le composant n'invente aucune grandeur : il appelle `compoundExposure`, `organismResponse`
 * et `bloodResponse`, puis affiche les descripteurs et les réponses bornées. Aucun effet
 * pharmacologique, aucune dose, aucune indication ne sont produits ici.
 */
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, Prop } from "@/components/ui";
import { fmtNumber } from "@/i18n";
import {
  EXPOSURE_MAX_LOAD_MG_PER_L,
  MODEL_ORGANISMS,
  bloodResponse,
  buildBloodTimeline,
  compoundExposure,
  evaluateOrganism,
  toBloodInput,
  toOrganismInput,
  type ModelOrganismId,
} from "@nexus-lab/wetlab-engine";

interface Props {
  composition: Record<string, number>;
  molarMassGPerMol: number | null;
  functionalGroupIds: readonly string[];
  aromaticRings?: number;
  /** Nom proposé, affiché tel quel (identité chimique seulement). */
  nameFr?: string;
  defaultLoadMgPerL?: number;
}

const MEDIUM = { ph: 7.4, temperatureC: 37, osmolarityMOsm: 290 };

const SEVERITY_LABEL = ["inchangé", "léger", "marqué", "très réduit"] as const;
const SEVERITY_TONE = ["ok", "cy", "am", "mg"] as const;

export function LabCompoundEffect({
  composition,
  molarMassGPerMol,
  functionalGroupIds,
  aromaticRings = 0,
  nameFr,
  defaultLoadMgPerL = 100,
}: Props) {
  const [load, setLoad] = useState(defaultLoadMgPerL);
  const [organismId, setOrganismId] = useState<ModelOrganismId>("daphnie");

  const exposure = useMemo(
    () =>
      compoundExposure({
        composition,
        molarMassGPerMol,
        functionalGroupIds,
        aromaticRings,
        loadMgPerL: load,
        mediumPh: MEDIUM.ph,
        mediumTemperatureC: MEDIUM.temperatureC,
      }),
    [composition, molarMassGPerMol, functionalGroupIds, aromaticRings, load],
  );

  const organism = useMemo(
    () => evaluateOrganism(toOrganismInput(exposure, organismId, MEDIUM)),
    [exposure, organismId],
  );

  const blood = useMemo(() => bloodResponse(toBloodInput(exposure, MEDIUM)), [exposure]);
  const frames = useMemo(() => buildBloodTimeline(toBloodInput(exposure, MEDIUM), 8), [exposure]);
  const last = frames[frames.length - 1];

  const empty = Object.keys(composition).length === 0;

  return (
    <Panel
      title="Zone de test : effet du composé"
      notch
      action={<Badge tone="vio">{exposure.formulaFr ?? "—"}</Badge>}
    >
      {empty ? (
        <Notice kind="info">
          Assemblez au moins un atome pour décrire un composé : la zone de test utilise la composition réelle du graphe.
        </Notice>
      ) : (
        <>
          <div className="lab-exposure-head">
            <div>
              <span className="kicker">Composé testé</span>
              <strong>{nameFr?.trim() || exposure.formulaFr}</strong>
              <span className="small mut mono"> · {fmtNumber(exposure.molarMassGPerMol ?? 0, 3)} g/mol</span>
            </div>
            <Badge tone="cy">{exposure.modelVersion}</Badge>
          </div>

          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="lab-exposure-load">
              Charge d'échantillon simulée : <span className="mono">{Math.round(load)} mg/L</span>
            </label>
            <input
              id="lab-exposure-load"
              type="range"
              min={0}
              max={EXPOSURE_MAX_LOAD_MG_PER_L}
              step={5}
              value={load}
              onChange={(e) => setLoad(Number(e.target.value))}
            />
            <p className="small mut" style={{ margin: "4px 0 0" }}>
              Concentration molaire correspondante :{" "}
              <span className="mono">{fmtNumber(exposure.concentrationMmolPerL, 3)} mmol/L</span> · particules{" "}
              <span className="mono">{exposure.particlesPerMolecule}</span> par molécule.
            </p>
          </div>

          <div className="grid-2" style={{ marginTop: 10 }}>
            {exposure.descriptors.map((desc) => (
              <Prop key={desc.id} label={desc.labelFr} value={desc.displayFr} note={desc.explanationFr} />
            ))}
          </div>

          <h4 className="kicker" style={{ marginTop: 14 }}>
            Organisme modèle
          </h4>
          <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
            {MODEL_ORGANISMS.map((o) => (
              <button
                key={o.id}
                type="button"
                className={`btn btn--sm ${organismId === o.id ? "btn--primary" : ""}`}
                aria-pressed={organismId === o.id}
                onClick={() => setOrganismId(o.id)}
              >
                {o.nameFr}
              </button>
            ))}
          </div>

          <div className="lab-exposure-result" data-testid="lab-exposure-organism">
            <div className="lab-exposure-result__value">
              <span className="kicker">{organism.observableFr}</span>
              <strong className="mono">{organism.observed}</strong>
              <span className="small mut">
                {organism.unit} · base {organism.baseline}
              </span>
            </div>
            <Badge tone={SEVERITY_TONE[organism.severity]}>{SEVERITY_LABEL[organism.severity]}</Badge>
            <p className="small" style={{ margin: 0 }}>
              {organism.explanationFr}
            </p>
          </div>

          <h4 className="kicker" style={{ marginTop: 14 }}>
            Prélèvement modèle
          </h4>
          <div className="lab-exposure-grid">
            {blood.components.map((c) => (
              <div key={c.id} className="lab-exposure-cell">
                <span className="lab-blood-dot" style={{ background: c.color }} />
                <span className="small">{c.nameFr}</span>
                <span className="mono">
                  {c.observed}
                  <span className="small mut"> / {c.baseline}</span>
                </span>
                <span className="small mut">{c.effectFr}</span>
              </div>
            ))}
          </div>
          <p className="small mut" style={{ margin: "8px 0 0" }}>
            Indice de perturbation du prélèvement : <span className="mono">{blood.disturbanceIndex} / 100</span>
            {last ? ` · à t = ${last.t} s, hémolyse modèle ${Math.round(last.hemolysis * 100)} %.` : ""}
          </p>

          <div className="row" style={{ marginTop: 10, gap: 6 }}>
            <Badge tone="cy">
              <Icon name="cell" size={12} /> Sans toxicité ni dose
            </Badge>
            <Badge tone="vio">Identité chimique publique</Badge>
          </div>

          {exposure.warningsFr.length > 0 && (
            <Notice kind="warn">
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {exposure.warningsFr.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Notice>
          )}

          <Notice kind="warn">{exposure.disclaimerFr}</Notice>
        </>
      )}
    </Panel>
  );
}
