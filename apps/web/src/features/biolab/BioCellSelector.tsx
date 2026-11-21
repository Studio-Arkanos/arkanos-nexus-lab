/**
 * Sélecteur SVG d'organite : rendu par forme **réelle** de l'organite (réticulum, empilement,
 * chaîne, étoile, capsule), avec numéro d'ordre de lecture et survol accessible.
 *
 * Aucune géométrie inventée : les positions viennent du moteur (`CELL_MODELS`), le composant ne fait
 * que dessiner. Les formes sont volontairement stylisées et hors échelle (L0).
 */
import type { CellModelSpec, CellOrganelleSpec } from "@nexus-lab/biolab-engine";

interface Props {
  cell: CellModelSpec;
  selectedId: string;
  onSelect: (id: string) => void;
}

function OrganelleShape({ org, selected }: { org: CellOrganelleSpec; selected: boolean }) {
  const fillOpacity = selected ? 0.42 : 0.2;
  const common = {
    fill: org.color,
    fillOpacity,
    stroke: org.color,
    strokeWidth: selected ? 2.8 : 1.5,
  };
  switch (org.shape) {
    case "circle":
      return <circle cx={org.x} cy={org.y} r={org.id.includes("ribosome") ? 9 : 26} {...common} />;
    case "oval":
      return (
        <ellipse
          cx={org.x}
          cy={org.y}
          rx={org.id === "vacuole" ? 66 : org.id === "membrane-p" ? 120 : 36}
          ry={org.id === "vacuole" ? 44 : org.id === "membrane-p" ? 88 : 22}
          {...common}
        />
      );
    case "capsule":
      return (
        <rect x={org.x - 26} y={org.y - 12} width="52" height="24" rx="12" {...common} />
      );
    case "elongated":
      return (
        <path
          d={`M ${org.x - 34} ${org.y} q 17 -12 34 0 q 17 12 34 0`}
          fill="none"
          stroke={org.color}
          strokeWidth={selected ? 2.8 : 1.8}
          strokeLinecap="round"
        />
      );
    case "reticulum":
      return (
        <g fill="none" stroke={org.color} strokeWidth={selected ? 2.6 : 1.6} opacity={selected ? 1 : 0.75}>
          <path d={`M ${org.x + 16} ${org.y - 26} q -18 6 -26 20 q -8 14 4 26 q 12 12 30 6`} />
          <path d={`M ${org.x + 30} ${org.y - 14} q -16 10 -20 24 q -4 14 10 20`} />
          <path d={`M ${org.x + 8} ${org.y - 36} q -22 10 -30 28`} />
        </g>
      );
    case "stack":
      return (
        <g>
          {[0, 1, 2, 3].map((k) => (
            <rect
              key={k}
              x={org.x - 24 + k}
              y={org.y - 22 + k * 12}
              width={48 - k * 2}
              height="7"
              rx="3.5"
              fill={org.color}
              fillOpacity={fillOpacity + (selected ? 0.1 : 0)}
              stroke={org.color}
              strokeWidth={selected ? 1.8 : 1}
            />
          ))}
        </g>
      );
    case "chain":
      return (
        <g fill="none" stroke={org.color} strokeWidth={selected ? 2.4 : 1.6} opacity={selected ? 1 : 0.8}>
          <path d={`M ${org.x - 40} ${org.y} q 10 -18 20 0 q 10 18 20 0 q 10 -18 20 0 q 10 18 20 0`} />
        </g>
      );
    case "star":
      return (
        <g fill={org.color} fillOpacity={fillOpacity + 0.2}>
          {[
            [org.x, org.y],
            [org.x + 14, org.y + 10],
            [org.x - 12, org.y + 12],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={4.5} />
          ))}
        </g>
      );
    case "wall":
    default:
      return null;
  }
}

export function BioCellSelector({ cell, selectedId, onSelect }: Props) {
  const ordered = [...cell.organelles].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  return (
    <svg viewBox="0 0 360 250" className="bio-cell-svg" role="group" aria-label={cell.title}>
      {/* Enveloppe cellulaire */}
      {cell.id === "eukaryote-plant" ? (
        <polygon
          points="45,25 315,25 335,125 315,225 45,225 25,125"
          fill="rgba(47, 209, 130, 0.08)"
          stroke="#4de39c"
          strokeWidth="4"
        />
      ) : cell.id === "prokaryote" ? (
        <>
          <rect x="45" y="45" width="250" height="150" rx="75" fill="rgba(255, 180, 84, 0.07)" stroke="#ffb454" strokeWidth="4" />
          <path d="M 295 120 Q 320 95 338 122 T 355 118" fill="none" stroke="#35e0ff" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <ellipse cx="180" cy="125" rx="145" ry="98" fill="rgba(53, 224, 255, 0.07)" stroke="#35e0ff" strokeWidth="3.5" />
      )}

      {ordered
        .filter((o) => o.shape !== "wall")
        .map((org) => {
          const selected = org.id === selectedId;
          return (
            <g
              key={org.id}
              style={{ cursor: "pointer" }}
              onClick={() => onSelect(org.id)}
              role="button"
              tabIndex={0}
              aria-label={org.name}
              aria-pressed={selected}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(org.id);
                }
              }}
              data-testid={`bio-organelle-${org.id}`}
            >
              <OrganelleShape org={org} selected={selected} />
              <text
                x={org.x}
                y={org.y + 4}
                textAnchor="middle"
                fill="#eef6ff"
                fontSize="9.5"
                fontWeight={selected ? 700 : 500}
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {org.order ?? ""}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
