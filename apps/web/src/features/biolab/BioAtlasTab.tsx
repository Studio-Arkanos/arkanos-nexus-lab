import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CELL_MODELS,
  REFERENCE_BIOMOLECULES,
  buildCanonicalBdnaPdb,
  buildCanonicalBdnaSdf,
  type CellModelId,
} from "@nexus-lab/biolab-engine";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, downloadText } from "@/components/ui";
import { Viewer2D } from "@/features/molecules/Viewer2D";
import { Viewer3D } from "@/features/molecules/Viewer3D";
import { useDict } from "@/i18n";
import { BioDisclosureCard } from "./BioDisclosureCard";

export function BioAtlasTab() {
  const d = useDict();
  const b = d.biolab.atlas;

  const [cellId, setCellId] = useState<CellModelId>("eukaryote-animal");
  const cell = useMemo(() => CELL_MODELS.find((c) => c.id === cellId) ?? CELL_MODELS[0]!, [cellId]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(cell.organelles[0]!.id);
  const [dnaMode, setDnaMode] = useState<"3d" | "2d">("3d");

  const activeOrganelle = useMemo(
    () => cell.organelles.find((o) => o.id === selectedOrgId) ?? cell.organelles[0]!,
    [cell, selectedOrgId],
  );

  const bdnaSdf = useMemo(() => buildCanonicalBdnaSdf(10), []);
  const bdnaPdb = useMemo(() => buildCanonicalBdnaPdb(10), []);

  const handleSelectCell = (id: CellModelId) => {
    setCellId(id);
    const nextCell = CELL_MODELS.find((c) => c.id === id) ?? CELL_MODELS[0]!;
    setSelectedOrgId(nextCell.organelles[0]!.id);
  };

  return (
    <div className="stack">
      <Panel title={b.cellSectionTitle} className="stack">
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {CELL_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`btn btn--sm ${m.id === cell.id ? "btn--primary" : ""}`}
              onClick={() => handleSelectCell(m.id)}
            >
              {m.title.split(" (")[0]}
            </button>
          ))}
        </div>

        <p className="mut small" style={{ margin: 0 }}>
          {cell.subtitle} — {cell.scaleNote}
        </p>

        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="stack">
            <svg viewBox="0 0 360 250" className="bio-cell-svg" role="img" aria-label={cell.title}>
              {cell.id === "eukaryote-plant" ? (
                <polygon
                  points="45,25 315,25 335,125 315,225 45,225 25,125"
                  fill="rgba(47, 209, 130, 0.08)"
                  stroke="#4de39c"
                  strokeWidth="4"
                />
              ) : cell.id === "prokaryote" ? (
                <>
                  <rect
                    x="45"
                    y="45"
                    width="250"
                    height="150"
                    rx="75"
                    fill="rgba(255, 180, 84, 0.07)"
                    stroke="#ffb454"
                    strokeWidth="4"
                  />
                  <path
                    d="M 295 120 Q 320 95 338 122 T 355 118"
                    fill="none"
                    stroke="#35e0ff"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <ellipse
                  cx="180"
                  cy="125"
                  rx="145"
                  ry="98"
                  fill="rgba(53, 224, 255, 0.07)"
                  stroke="#35e0ff"
                  strokeWidth="3.5"
                />
              )}

              {cell.organelles
                .filter((o) => o.shape !== "wall")
                .map((org) => {
                  const isSel = org.id === activeOrganelle.id;
                  const sw = isSel ? 3 : 1.5;
                  return (
                    <g
                      key={org.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => setSelectedOrgId(org.id)}
                    >
                      {org.shape === "circle" && (
                        <circle
                          cx={org.x}
                          cy={org.y}
                          r={org.id.includes("ribosome") ? 10 : 28}
                          fill={org.color}
                          fillOpacity={isSel ? 0.48 : 0.25}
                          stroke={org.color}
                          strokeWidth={sw}
                        />
                      )}
                      {org.shape === "oval" && (
                        <ellipse
                          cx={org.x}
                          cy={org.y}
                          rx={org.id === "vacuole" ? 64 : 36}
                          ry={org.id === "vacuole" ? 42 : 22}
                          fill={org.color}
                          fillOpacity={isSel ? 0.45 : 0.22}
                          stroke={org.color}
                          strokeWidth={sw}
                        />
                      )}
                      {org.shape === "capsule" && (
                        <rect
                          x={org.x - 24}
                          y={org.y - 12}
                          width="48"
                          height="24"
                          rx="12"
                          fill={org.color}
                          fillOpacity={isSel ? 0.48 : 0.24}
                          stroke={org.color}
                          strokeWidth={sw}
                        />
                      )}
                      <text
                        x={org.x}
                        y={org.y + 4}
                        textAnchor="middle"
                        fill="#eef6ff"
                        fontSize="10"
                        fontWeight={isSel ? "700" : "500"}
                      >
                        {org.name.split(" ")[0]}
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>

          <div className="stack">
            <div className="kicker">{b.organellePickerTitle}</div>
            <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
              {cell.organelles.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  className={`bio-org-chip ${org.id === activeOrganelle.id ? "bio-org-chip--active" : ""}`}
                  onClick={() => setSelectedOrgId(org.id)}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 99,
                      background: org.color,
                      display: "inline-block",
                    }}
                  />
                  <span className="small">{org.name}</span>
                </button>
              ))}
            </div>

            <div className="bio-metric stack" style={{ gap: 6 }}>
              <div className="row between">
                <strong>{activeOrganelle.name}</strong>
                <Badge tone="cy">{d.provenance.pedagogicalModel}</Badge>
              </div>
              <p className="small" style={{ margin: 0 }}>{activeOrganelle.role}</p>
              <p className="mut small" style={{ margin: 0 }}>
                <strong>Abstraction :</strong> {activeOrganelle.abstractionNote}
              </p>
            </div>

            <BioDisclosureCard disclosure={cell.disclosure} />
          </div>
        </div>
      </Panel>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Panel
          title={b.dnaSectionTitle}
          action={
            <div className="row" style={{ gap: 6 }}>
              <div className="seg" role="group" aria-label={b.dnaSectionTitle}>
                <button
                  type="button"
                  className={`seg__btn ${dnaMode === "3d" ? "seg__btn--on" : ""}`}
                  onClick={() => setDnaMode("3d")}
                >
                  {d.actions.view3d}
                </button>
                <button
                  type="button"
                  className={`seg__btn ${dnaMode === "2d" ? "seg__btn--on" : ""}`}
                  onClick={() => setDnaMode("2d")}
                >
                  {d.actions.view2d}
                </button>
              </div>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => downloadText("nexus-lab-bdna-idealized-10pb.pdb", bdnaPdb)}
              >
                <Icon name="download" size={14} /> PDB
              </button>
            </div>
          }
          className="stack"
        >
          <Notice kind="info">{b.dnaNotice}</Notice>
          {dnaMode === "3d" ? (
            <Viewer3D
              sdf={bdnaSdf}
              moleculeId="bdna-idealized-10pb"
              moleculeName="Double hélice B-ADN canonique (10 pb)"
              origin="nexus-unit-cell-from-measured-lattice"
              initialTilt={{ x: 68, y: -20 }}
              originBadgeText="Modèle éducatif L0"
              originTitleText="Double hélice B-ADN idéalisée (3,4 Å / pb, rotation 36° / pb) — schéma pédagogique, non issu d'une cristallographie PDB expérimentale."
              fallback={<Viewer2D sdf={bdnaSdf} />}
            />
          ) : (
            <Viewer2D sdf={bdnaSdf} />
          )}
        </Panel>

        <Panel title={b.biomoleculesTitle} className="stack">
          <p className="mut small" style={{ margin: 0 }}>{b.biomoleculesSubtitle}</p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }} className="stack">
            {REFERENCE_BIOMOLECULES.map((item) => (
              <li
                key={item.moleculeId}
                className="row between"
                style={{ padding: "8px 0", borderBottom: "1px solid var(--line2)", gap: 10 }}
              >
                <div>
                  <div className="row" style={{ gap: 6 }}>
                    <strong>{item.nameFr}</strong>
                    <Badge tone="cy">{item.category}</Badge>
                  </div>
                  <div className="mut small">{item.role}</div>
                </div>
                <Link to={`/molecules/${item.moleculeId}`} className="btn btn--sm">
                  <Icon name="molecule" size={14} /> {d.actions.open}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
