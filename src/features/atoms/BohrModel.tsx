import { useMemo } from "react";
import { useDict } from "@/i18n";
import { electronShells } from "@/scientific/electrons";
import type { ChemicalElement } from "@/scientific/types";
import { Badge, Notice } from "@/components/ui";

/**
 * Schéma « modèle de Bohr » — représentation pédagogique explicitement limitée :
 * couches concentriques = répartition par nombre quantique principal n.
 * Aucune animation orbitale ; aucune prétention de réalisme spatial.
 */
export function BohrModel({ el }: { el: ChemicalElement }) {
  const d = useDict();
  const shells = useMemo(() => (el.electronConfiguration ? electronShells(el.electronConfiguration) : null), [el]);
  const neutrons = el.atomicWeight !== null ? Math.max(0, Math.round(el.atomicWeight) - el.atomicNumber) : null;

  if (!shells || !shells.ok) {
    return <Notice kind="warn">{d.status.noData}</Notice>;
  }
  const n = shells.value.shells.length;
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const rNucleus = 22;
  const rMax = size / 2 - 14;
  const step = (rMax - rNucleus - 10) / Math.max(n, 1);

  return (
    <div className="stack">
      <div className="row between">
        <Badge tone="vio">{d.provenance.pedagogicalModel}</Badge>
        {shells.value.predicted && <Badge tone="am">{d.elements.electronConfigurationPredicted}</Badge>}
      </div>
      <svg
        className="bohr"
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`${d.elements.bohrTitle} — ${el.nameFr} : ${shells.value.shells.join(", ")} ${d.elements.shells.toLowerCase()}`}
      >
        <circle cx={cx} cy={cy} r={rNucleus} fill="rgba(255,180,84,.18)" stroke="var(--am)" strokeWidth={1.5} />
        <text x={cx} y={cy - 3} textAnchor="middle" fill="var(--am)" fontFamily="var(--fm)" fontSize={11}>
          {el.atomicNumber} p⁺
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="var(--mut)" fontFamily="var(--fm)" fontSize={10}>
          {neutrons !== null ? `${neutrons} n⁰` : "n : —"}
        </text>
        {shells.value.shells.map((count, i) => {
          const r = rNucleus + 10 + step * (i + 1);
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--line)" strokeWidth={1} />
              <text x={cx + r + 2} y={cy - 4} fill="var(--mut)" fontFamily="var(--fm)" fontSize={9}>
                n={i + 1}
              </text>
              {Array.from({ length: Math.min(count, 32) }, (_, k) => {
                const a = (2 * Math.PI * k) / count - Math.PI / 2;
                return <circle key={k} cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r={count > 18 ? 2.6 : 3.4} fill="var(--cy)" />;
              })}
            </g>
          );
        })}
      </svg>
      <div className="shell-list" aria-label={d.elements.shells}>
        {shells.value.shells.map((c, i) => (
          <Badge key={i} tone="cy">
            n={i + 1} : {c} e⁻
          </Badge>
        ))}
      </div>
      <p className="mut small">{d.elements.bohrLegend}</p>
      <p className="mut small">{d.elements.neutronsNote}</p>
    </div>
  );
}
