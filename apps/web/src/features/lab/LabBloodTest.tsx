/**
 * Panneau « sang & composantes » : érythrocytes, thrombocytes, leucocytes et plasma.
 *
 * Les indices affichés sont calculés par le moteur (`bloodResponse`) et la chronologie animée
 * provient de `buildBloodTimeline` : aucune valeur n'est inventée dans le composant. Toutes les
 * grandeurs sont des indices relatifs bornés sur une base 100 — jamais une numération clinique.
 */
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, Prop } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import {
  BLOOD_BASELINE,
  BLOOD_TIMELINE_FPS,
  bloodResponse,
  buildBloodTimeline,
  estimateOsmolarity,
  findSpecies,
  type BloodInput,
  type BloodResult,
  type BloodTimelineFrame,
  type LabOutput,
} from "@nexus-lab/wetlab-engine";

interface Props {
  output: LabOutput | null;
  onSaveReport: (result: BloodResult) => void;
}

function severityTone(s: number): "ok" | "cy" | "am" | "mg" {
  return s === 0 ? "ok" : s === 1 ? "cy" : s === 2 ? "am" : "mg";
}

/** Entrée du modèle dérivée du mélange de la paillasse (pH, température, osmolarité, particules). */
function bloodInputFromOutput(output: LabOutput | null, organicLoad: number): BloodInput {
  if (!output) {
    return {
      ph: BLOOD_BASELINE.ph,
      temperatureC: BLOOD_BASELINE.temperatureC,
      osmolarityMOsm: BLOOD_BASELINE.osmolarityMOsm,
      organicLoad,
      particles: 0,
      acidLoadMmolPerL: 0,
    };
  }
  const osmolarity = estimateOsmolarity(
    Object.entries(output.solution.amountsMolMmol).map(([id, mmol]) => {
      const s = findSpecies(id);
      const particles = s?.ions?.reduce((n, ion) => n + ion.count, 0) ?? 1;
      return { particles, mmolPerL: (mmol / Math.max(output.solution.volumeMl, 1e-6)) * 1000 };
    }),
  );
  const phMetric = output.metrics.find((m) => m.labelFr === "pH du mélange");
  const tempMetric = output.metrics.find((m) => m.labelFr === "Température simulée");
  const ph = Number(phMetric?.value ?? BLOOD_BASELINE.ph);
  // Charge acide du modèle : écart de protons par rapport au pH de repos, converti en mmol/L (borné).
  const acidLoad = Math.max(0, (BLOOD_BASELINE.ph - ph) * 10);
  return {
    ph,
    temperatureC: Number(tempMetric?.value ?? BLOOD_BASELINE.temperatureC),
    osmolarityMOsm: osmolarity > 0 ? osmolarity : BLOOD_BASELINE.osmolarityMOsm,
    organicLoad,
    particles: Math.min(1, output.solution.turbidity),
    acidLoadMmolPerL: acidLoad,
  };
}

export function LabBloodTest({ output, onSaveReport }: Props) {
  const d = useDict();
  const [organicLoad, setOrganicLoad] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);

  const input = useMemo(() => bloodInputFromOutput(output, organicLoad), [output, organicLoad]);
  const result = useMemo(() => bloodResponse(input), [input]);
  const timeline = useMemo(() => buildBloodTimeline(input, 12), [input]);

  useEffect(() => {
    setFrameIndex(0);
    setPlaying(false);
  }, [input]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setFrameIndex((i) => {
        if (i + 1 >= timeline.length) {
          window.clearInterval(id);
          setPlaying(false);
          return timeline.length - 1;
        }
        return i + 1;
      });
    }, 1000 / BLOOD_TIMELINE_FPS);
    return () => window.clearInterval(id);
  }, [playing, timeline.length]);

  const frame: BloodTimelineFrame | undefined = timeline[Math.min(frameIndex, timeline.length - 1)];
  return (
    <div className="lab-layout">
      <div className="stack">
        <Panel title="Prélèvement modèle">
          <p className="small mut" style={{ marginTop: 0 }}>
            Les quatre composantes réagissent au milieu préparé sur la paillasse : pH, température, osmolarité et
            particules en suspension. Toutes les valeurs sont des <strong>indices relatifs</strong> sur une base 100.
          </p>
          <div className="grid-2">
            <Prop label="pH plasmatique du modèle" value={fmtNumber(result.plasmaPh, 2)} mono />
            <Prop label="Bicarbonates restants" value={`${fmtNumber(result.bicarbonateRemaining, 1)} mmol/L`} mono />
            <Prop label="Osmolarité du mélange" value={`${Math.round(input.osmolarityMOsm)} mOsm/L`} mono />
            <Prop label="Température" value={`${Math.round(input.temperatureC)} °C`} mono />
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="lab-organic-load">
              Charge organique du modèle (éthanol) : <span className="mono">{Math.round(organicLoad * 100)} % vol.</span>
            </label>
            <input
              id="lab-organic-load"
              type="range"
              min={0}
              max={0.2}
              step={0.01}
              value={organicLoad}
              onChange={(e) => setOrganicLoad(Number(e.target.value))}
            />
          </div>
          <div className="lab-blood-index">
            <div>
              <span className="kicker">Indice de perturbation</span>
              <strong className="mono">{result.disturbanceIndex}</strong>
              <span className="mut small"> / 100</span>
            </div>
            <div className="lab-blood-index__bar" aria-hidden="true">
              <span
                style={{
                  width: `${result.disturbanceIndex}%`,
                  background: result.disturbanceIndex > 60 ? "#ff5d6c" : result.disturbanceIndex > 30 ? "#ffb454" : "#4de39c",
                }}
              />
            </div>
          </div>

          <h4 className="kicker" style={{ marginTop: 12 }}>
            Facteurs pris en compte
          </h4>
          <ul className="lab-balance">
            {result.driversFr.map((drv) => (
              <li key={drv}>
                <Icon name="target" size={13} />
                <span>{drv}</span>
              </li>
            ))}
          </ul>

          {result.warningsFr.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <Notice kind="warn">
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {result.warningsFr.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Notice>
            </div>
          )}

          <Notice kind="warn">{result.disclaimerFr}</Notice>
        </Panel>

        <Panel title="Détail par composante">
          <ul className="lab-blood-list">
            {result.components.map((c) => (
              <li key={c.id}>
                <span className="lab-blood-dot" style={{ background: c.color }} />
                <div className="lab-blood-list__body">
                  <strong>{c.nameFr}</strong>
                  <span className="small mut">{c.observableFr}</span>
                  <span className="small">{c.explanationFr}</span>
                </div>
                <div className="lab-blood-list__value">
                  <span className="mono">{c.observed}</span>
                  <span className="small mut">{c.unit}</span>
                  <Badge tone={severityTone(c.severity)}>{c.effectFr}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="stack">
        <Panel
          title="Animation du prélèvement"
          notch
          action={
            <div className="row">
              <Badge tone="cy">
                {d.lab.reactions.frame} {Math.min(frameIndex + 1, timeline.length)} / {timeline.length}
              </Badge>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={() => {
                  if (!playing && frameIndex >= timeline.length - 1) setFrameIndex(0);
                  setPlaying((p) => !p);
                }}
              >
                <Icon name={playing ? "pause" : "play"} size={14} /> {playing ? "Pause" : "Lire"}
              </button>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setPlaying(false);
                  setFrameIndex(0);
                }}
              >
                <Icon name="refresh" size={14} /> Début
              </button>
            </div>
          }
        >
          <BloodScene frame={frame} result={result} />
          <div className="lab-anim__captions" style={{ marginTop: 10 }}>
            <input
              type="range"
              min={0}
              max={Math.max(0, timeline.length - 1)}
              value={Math.min(frameIndex, timeline.length - 1)}
              aria-label="Image de l'animation du prélèvement"
              onChange={(e) => {
                setPlaying(false);
                setFrameIndex(Number(e.target.value));
              }}
            />
            <p className="small mut" style={{ margin: "6px 0 0" }}>
              {frame?.captionFr ?? "—"} · t = {frame?.t ?? 0} s
            </p>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn--sm" onClick={() => onSaveReport(result)}>
              <Icon name="download" size={14} /> Enregistrer au journal
            </button>
          </div>
        </Panel>

        <Panel title="Lecture pédagogique">
          <ul className="lab-balance">
            <li>
              <span className="lab-blood-dot" style={{ background: "#ff5d6c" }} />
              <span>
                <strong>Globules rouges</strong> : la déformabilité baisse quand l'osmolarité s'éloigne de 290 mOsm/L
                (fragilisation osmotique) et quand le pH chute.
              </span>
            </li>
            <li>
              <span className="lab-blood-dot" style={{ background: "#ffb454" }} />
              <span>
                <strong>Plaquettes</strong> : l'indice d'activation monte avec l'écart de pH, les particules et la charge
                organique — c'est un indice de réaction, pas un test de coagulation.
              </span>
            </li>
            <li>
              <span className="lab-blood-dot" style={{ background: "#9b7bff" }} />
              <span>
                <strong>Globules blancs</strong> : la mobilité relative diminue en milieu acide, froid ou hypertonique.
              </span>
            </li>
            <li>
              <span className="lab-blood-dot" style={{ background: "#35e0ff" }} />
              <span>
                <strong>Plasma</strong> : le pH est recalculé par Henderson–Hasselbalch avec 24 mmol/L de bicarbonates et
                une pCO₂ de 40 mmHg ; la charge acide consomme le tampon avant d'abaisser le pH.
              </span>
            </li>
          </ul>
          <p className="small mut" style={{ marginBottom: 0 }}>
            Aucune numération cellulaire, aucune donnée de toxicité, aucune dose : ce panneau ne permet pas et ne doit pas
            permettre d'évaluer un risque sanitaire.
          </p>
        </Panel>
      </div>
    </div>
  );
}

/** Scène SVG : plasma, globules rouges, plaquettes et leucocytes, animés par la trame du moteur. */
function BloodScene({ frame, result }: { frame?: BloodTimelineFrame; result: BloodResult }) {
  const hemolysis = frame?.hemolysis ?? 0;
  const aggregation = frame?.aggregation ?? 0;
  const activation = frame?.plateletActivation ?? 0;
  const migration = frame?.leukocyteMigration ?? 1;
  const turbidity = frame?.turbidity ?? 0;

  // Positions déterministes (aucun aléatoire) : grille régulière perturbée par l'agrégation.
  const erythrocytes = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const col = i % 7;
        const row = Math.floor(i / 7);
        const jitter = ((i * 37) % 11) / 11 - 0.5;
        return {
          key: i,
          cx: 46 + col * 48 + jitter * 10 + aggregation * (((i * 13) % 9) - 4),
          cy: 44 + row * 46 + jitter * 8 + aggregation * (((i * 7) % 7) - 3),
          r: 11 + ((i * 5) % 4),
        };
      }),
    [aggregation],
  );

  const platelets = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        key: i,
        cx: 70 + ((i * 97) % 300),
        cy: 40 + ((i * 61) % 190),
        r: 3 + (i % 3),
      })),
    [],
  );

  const leukocytes = useMemo(
    () =>
      Array.from({ length: 4 }, (_, i) => ({
        key: i,
        cx: 120 + i * 78 + (migration - 1) * 26 * (i % 2 === 0 ? 1 : -1),
        cy: 210 - i * 34 + (migration - 1) * 18,
        r: 13 + i,
      })),
    [migration],
  );

  const plasmaColor = result.plasmaPh < 7.3 ? "#8a5a6a" : result.plasmaPh > 7.5 ? "#4a6f8a" : "#3c5a76";

  return (
    <svg
      className="lab-blood-scene"
      viewBox="0 0 420 280"
      role="img"
      aria-label={`Prélèvement modèle — pH ${result.plasmaPh}, perturbation ${result.disturbanceIndex} sur 100`}
      data-testid="lab-blood-scene"
    >
      <defs>
        <clipPath id="lab-blood-clip">
          <rect x="24" y="20" width="372" height="232" rx="18" />
        </clipPath>
        <radialGradient id="lab-blood-plasma">
          <stop offset="0%" stopColor={plasmaColor} stopOpacity="0.55" />
          <stop offset="100%" stopColor={plasmaColor} stopOpacity="0.95" />
        </radialGradient>
      </defs>

      <rect x="24" y="20" width="372" height="232" rx="18" fill="url(#lab-blood-plasma)" stroke="#9fb3d1" strokeWidth="1.6" />

      <g clipPath="url(#lab-blood-clip)">
        {/* Turbidité particulaire */}
        {turbidity > 0.03 &&
          Array.from({ length: Math.round(turbidity * 26) }, (_, i) => (
            <circle key={`p-${i}`} cx={34 + ((i * 73) % 350)} cy={28 + ((i * 47) % 216)} r={1.6 + (i % 3) * 0.7} fill="#e9f4ff" fillOpacity={0.35} />
          ))}

        {/* Érythrocytes : disques biconcaves, éclatés selon l'hémolyse du modèle */}
        {erythrocytes.map((c) => {
          const broken = (c.key / erythrocytes.length) < hemolysis;
          return (
            <g key={c.key}>
              <circle
                cx={c.cx}
                cy={broken ? c.cy + 6 : c.cy}
                r={c.r}
                fill="#ff5d6c"
                fillOpacity={broken ? 0.25 : 0.9}
                stroke="#ffd0d5"
                strokeWidth="1.2"
                style={{ transition: "cx 380ms ease, cy 380ms ease, fill-opacity 380ms ease" }}
              />
              {!broken && (
                <circle cx={c.cx} cy={c.cy} r={c.r * 0.45} fill="#c73a4c" fillOpacity="0.55" style={{ transition: "cx 380ms ease, cy 380ms ease" }} />
              )}
            </g>
          );
        })}

        {/* Thrombocytes : petits fragments, halo qui grandit avec l'activation */}
        {platelets.map((c) => (
          <g key={`t-${c.key}`}>
            <circle cx={c.cx} cy={c.cy} r={c.r + activation * 4} fill="#ffb454" fillOpacity={0.12 + activation * 0.2} style={{ transition: "r 320ms ease" }} />
            <circle cx={c.cx} cy={c.cy} r={c.r} fill="#ffb454" style={{ transition: "r 320ms ease" }} />
          </g>
        ))}

        {/* Leucocytes : noyau violet et membrane déplacée par la migration du modèle */}
        {leukocytes.map((c) => (
          <g key={`l-${c.key}`} style={{ transition: "transform 420ms ease" }}>
            <circle cx={c.cx} cy={c.cy} r={c.r} fill="#9b7bff" fillOpacity="0.35" stroke="#c8b8ff" strokeWidth="1.4" />
            <circle cx={c.cx - 3} cy={c.cy - 2} r={c.r * 0.45} fill="#6a4fd0" />
          </g>
        ))}
      </g>

      <text x="34" y="270" fill="#9fb3d1" fontSize="11" fontFamily="monospace">
        pH {result.plasmaPh.toFixed(2)} · HCO₃⁻ {result.bicarbonateRemaining.toFixed(1)} mmol/L · activité {Math.round(activation * 100)} %
      </text>
    </svg>
  );
}
