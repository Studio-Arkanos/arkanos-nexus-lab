/**
 * Démonstration animée d'un **atome seul** : remplissage des couches électroniques, puis
 * ionisation vers le cation/anion le plus courant (charge entière, jamais « demi-charge »).
 *
 * Tout est déterministe et dérivé de la configuration électronique réelle de l'élément :
 * aucune orbitale 3D n'est simulée, le rendu est une lecture pédagogique de type Bohr.
 */
import { useEffect, useMemo, useState } from "react";
import { Badge, Notice, Panel } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { elementColor } from "@nexus-lab/chemistry";

export const ATOM_TIMELINE_FPS = 3;

export interface AtomFrame {
  t: number;
  /** Nombre d'électrons représentés. */
  electrons: number;
  /** Couches chargées, de la plus interne à la plus externe. */
  shells: number[];
  charge: number;
  captionFr: string;
}

/** Répartition en couches (2, 8, 18, 32) : lecture de type Bohr, pas un calcul de champ moyen. */
export function fillShells(totalElectrons: number): number[] {
  const caps = [2, 8, 18, 32];
  let remaining = Math.max(0, Math.round(totalElectrons));
  const out: number[] = [];
  for (const cap of caps) {
    if (remaining <= 0) break;
    const n = Math.min(cap, remaining);
    out.push(n);
    remaining -= n;
  }
  return out;
}

export function buildAtomTimeline(
  protons: number,
  electrons: number,
  charge: number,
  symbols: { protonFr: string; chargeFr: string; ionFr: string },
  frames = 10,
): AtomFrame[] {
  const n = Math.max(3, Math.round(frames));
  const out: AtomFrame[] = [];
  for (let i = 0; i < n; i++) {
    const t = Number((i / (n - 1)).toFixed(2));
    const progress = i / (n - 1);
    const count = Math.round(electrons + (protons - electrons) * progress);
    const shellProgress = fillShells(count);
    const isNeutral = count === protons;
    const captionFr = isNeutral
      ? `${symbols.protonFr} : ${count} électron(s) pour ${protons} proton(s) → ${symbols.chargeFr}.`
      : progress < 0.5
        ? `Remplissage des couches : ${shellProgress.length} couche(s), ${count} électron(s) représenté(s).`
        : `${symbols.ionFr} : ${count} électron(s) pour ${protons} proton(s) → charge ${charge > 0 ? `+${charge}` : charge}.`;
    out.push({ t, electrons: count, shells: shellProgress, charge: protons - count, captionFr });
  }
  return out;
}

interface Props {
  symbol: string;
  nameFr: string;
  protons: number;
  electrons: number;
  /** Charge de l'ion le plus courant (0 = pas d'ion proposé). */
  commonCharge: number;
}

export function AtomAnimationPanel({ symbol, nameFr, protons, electrons, commonCharge }: Props) {
  const frames = useMemo(
    () =>
      buildAtomTimeline(protons, electrons, commonCharge, {
        protonFr: `${nameFr} neutre`,
        chargeFr: "charge nette nulle",
        ionFr: `Ion courant de ${symbol}`,
      }),
    [protons, electrons, commonCharge, symbol, nameFr],
  );
  const [index, setIndex] = useState(frames.length - 1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setIndex(0);
    setPlaying(true);
  }, [protons, electrons]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setIndex((i) => {
        if (i + 1 >= frames.length) {
          window.clearInterval(id);
          setPlaying(false);
          return frames.length - 1;
        }
        return i + 1;
      });
    }, 1000 / ATOM_TIMELINE_FPS);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  const frame = frames[Math.min(index, frames.length - 1)]!;
  const color = elementColor(symbol);
  const size = 240;
  const center = size / 2;

  return (
    <Panel
      title="Lecture animée de l'atome"
      notch
      action={
        <div className="row">
          <Badge tone={frame.charge === 0 ? "ok" : "am"}>
            charge {frame.charge > 0 ? `+${frame.charge}` : frame.charge}
          </Badge>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => {
              if (!playing && index >= frames.length - 1) setIndex(0);
              setPlaying((p) => !p);
            }}
          >
            <Icon name={playing ? "pause" : "play"} size={14} /> {playing ? "Pause" : "Lire"}
          </button>
        </div>
      }
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="atoms-anim-scene"
        role="img"
        aria-label={`Couches électroniques de ${nameFr} — ${frame.captionFr}`}
        data-testid="atoms-anim-scene"
      >
        <circle cx={center} cy={center} r={16} fill={color} fillOpacity="0.85" />
        <text x={center} y={center + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0a1424">
          {symbol}
        </text>

        {frame.shells.map((count, ring) => {
          const r = 34 + ring * 26;
          const angleStep = (Math.PI * 2) / Math.max(count, 1);
          return (
            <g key={ring}>
              <circle cx={center} cy={center} r={r} fill="none" stroke="#28405f" strokeWidth="1" strokeDasharray="3 5" />
              {Array.from({ length: count }, (_, i) => {
                const angle = angleStep * i - Math.PI / 2;
                return (
                  <circle
                    key={i}
                    cx={center + Math.cos(angle) * r}
                    cy={center + Math.sin(angle) * r}
                    r={3.1}
                    fill="#35e0ff"
                    style={{ transition: "cx 260ms ease, cy 260ms ease" }}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>

      <div className="lab-anim__captions" style={{ marginTop: 8 }}>
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={index}
          aria-label="Image de la lecture animée de l'atome"
          onChange={(e) => {
            setPlaying(false);
            setIndex(Number(e.target.value));
          }}
        />
        <p className="small mut" style={{ margin: "6px 0 0" }}>
          {frame.captionFr}
        </p>
      </div>

      <Notice kind="info">
        Les couches sont remplies selon les capacités 2 · 8 · 18 · 32 et la charge illustrée est la plus courante : il
        s'agit d'une lecture pédagogique de type Bohr, pas d'une orbitale quantique ni d'une prédiction de réactivité.
      </Notice>
    </Panel>
  );
}
