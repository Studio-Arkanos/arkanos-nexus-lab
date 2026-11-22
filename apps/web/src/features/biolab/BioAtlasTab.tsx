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
import { usePreferences } from "@/app/PreferencesContext";
import { Viewer2D } from "@/features/molecules/Viewer2D";
import { Viewer3D } from "@/features/molecules/Viewer3D";
import { PROFILE_EFFECTS } from "@/services/capabilities";
import { useDict } from "@/i18n";
import { BioDisclosureCard } from "./BioDisclosureCard";
import { BioCellSelector } from "./BioCellSelector";
import { AtlasGallery } from "./atlas/AtlasGallery";

const SECTOR_LABELS: Record<string, string> = {
  membrane: "Membrane",
  cytosol: "Cytosol",
  noyau: "Noyau",
  endosymbiote: "Endosymbiote",
  paroi: "Paroi",
};

export function BioAtlasTab() {
  const d = useDict();
  const b = d.biolab.atlas;
  const { profile } = usePreferences();

  const [cellId, setCellId] = useState<CellModelId>("eukaryote-animal");
  const cell = useMemo(() => CELL_MODELS.find((c) => c.id === cellId) ?? CELL_MODELS[0]!, [cellId]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    cell.guidedTour?.[0] ?? cell.organelles[0]!.id,
  );
  // La 3D n'est pas ouverte d'office sur un appareil classé « essentiel » : chaque vue 3D crée un
  // contexte WebGL (ressource limitée) et le logiciel de rendu peut figer le fil principal d'un PC
  // modeste à chaque changement d'onglet. Le profil est lu au montage, sans jamais forcer la 2D
  // si l'utilisateur a déjà choisi la 3D.
  const [dnaMode, setDnaMode] = useState<"3d" | "2d">(() => (PROFILE_EFFECTS[profile].auto3d ? "3d" : "2d"));
  const [compareId, setCompareId] = useState<CellModelId | null>(null);
  // Deux modes dans le même onglet : le schéma interactif existant (conservé tel quel, c'est la
  // solution de repli et le mode simplifié) et la galerie de ressources vérifiées (0.14).
  const [mode, setMode] = useState<"schema" | "atlas">("schema");

  const orderedOrganelles = useMemo(
    () => [...cell.organelles].sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    [cell],
  );

  // `selectedOrgId` est initialisé depuis le premier modèle, mais il peut ne pas exister dans la
  // cellule affichée (ex. « membrane » vs « membrane-p », ou après un rechargement avec une
  // sélection mémorisée). On retombe alors sur le **premier organite de la visite guidée** de la
  // cellule courante, et non sur `organelles[0]` : c'est ce que l'interface montre réellement à
  // l'utilisateur, et c'est donc ce que la galerie de l'atlas doit filtrer.
  const activeOrganelle = useMemo(() => {
    const direct = cell.organelles.find((o) => o.id === selectedOrgId);
    if (direct) return direct;
    const guided = cell.guidedTour?.[0];
    return cell.organelles.find((o) => o.id === guided) ?? cell.organelles[0]!;
  }, [cell, selectedOrgId]);

  const partnerNames = useMemo(
    () =>
      (activeOrganelle.partners ?? [])
        .map((id) => cell.organelles.find((o) => o.id === id)?.name ?? id)
        .filter(Boolean),
    [activeOrganelle, cell],
  );

  const tourIndex = useMemo(
    () => (cell.guidedTour ?? []).indexOf(activeOrganelle.id),
    [cell.guidedTour, activeOrganelle.id],
  );

  const compareCell = useMemo(
    () => (compareId ? (CELL_MODELS.find((c) => c.id === compareId) ?? null) : null),
    [compareId],
  );

  const bdnaSdf = useMemo(() => buildCanonicalBdnaSdf(10), []);
  const bdnaPdb = useMemo(() => buildCanonicalBdnaPdb(10), []);

  const handleSelectCell = (id: CellModelId) => {
    setCellId(id);
    const nextCell = CELL_MODELS.find((c) => c.id === id) ?? CELL_MODELS[0]!;
    setSelectedOrgId(nextCell.guidedTour?.[0] ?? nextCell.organelles[0]!.id);
  };

  return (
    <div className="stack">
      <div className="row" role="tablist" aria-label={b.atlasVisualTitle} style={{ gap: 8 }}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "schema"}
          className={`btn btn--sm ${mode === "schema" ? "btn--primary" : ""}`}
          onClick={() => setMode("schema")}
        >
          <Icon name="dna" size={15} /> {b.schemaModeLabel}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "atlas"}
          className={`btn btn--sm ${mode === "atlas" ? "btn--primary" : ""}`}
          onClick={() => setMode("atlas")}
        >
          <Icon name="book" size={15} /> {b.atlasVisualTitle}
        </button>
      </div>

      {mode === "atlas" ? (
        <AtlasGallery structureKey={activeOrganelle.id} />
      ) : (
        <>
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
            <BioCellSelector cell={cell} selectedId={activeOrganelle.id} onSelect={setSelectedOrgId} />
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              <Badge tone="cy">
                {cell.organelles.length} {b.organelleCountSuffix}
              </Badge>
              {cell.dimensionsNote && <Badge tone="vio">{cell.dimensionsNote}</Badge>}
            </div>
            {cell.sizeComparisonFr && (
              <p className="small mut" style={{ margin: 0 }}>
                <strong>{b.orderOfMagnitude} :</strong> {cell.sizeComparisonFr}
              </p>
            )}
            {(cell.guidedTour ?? []).length > 0 && (
              <div className="bio-tour" role="group" aria-label={b.tourTitle}>
                <button
                  type="button"
                  className="btn btn--sm"
                  disabled={tourIndex <= 0}
                  onClick={() => {
                    const tour = cell.guidedTour ?? [];
                    const prev = tour[Math.max(0, tourIndex - 1)];
                    if (prev) setSelectedOrgId(prev);
                  }}
                >
                  <Icon name="chevron-left" size={14} /> {b.tourPrev}
                </button>
                <span className="small mut">
                  {b.tourTitle} : {tourIndex >= 0 ? tourIndex + 1 : "—"} / {(cell.guidedTour ?? []).length}
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  disabled={tourIndex >= (cell.guidedTour ?? []).length - 1}
                  onClick={() => {
                    const tour = cell.guidedTour ?? [];
                    const next = tour[Math.min(tour.length - 1, tourIndex + 1)];
                    if (next) setSelectedOrgId(next);
                  }}
                >
                  {b.tourNext} <Icon name="chevron-right" size={14} />
                </button>
              </div>
            )}
          </div>

          <div className="stack">
            <div className="kicker">{b.organellePickerTitle}</div>
            <div className="bio-organelle-list">
              {orderedOrganelles.map((org) => {
                const selected = org.id === activeOrganelle.id;
                return (
                  <button
                    key={org.id}
                    type="button"
                    className="bio-organelle-card"
                    aria-pressed={selected}
                    onClick={() => setSelectedOrgId(org.id)}
                    data-testid={`bio-organelle-card-${org.id}`}
                  >
                    <span
                      style={{
                        width: 11,
                        height: 11,
                        borderRadius: 99,
                        background: org.color,
                        display: "inline-block",
                        marginTop: 4,
                      }}
                    />
                    <span style={{ minWidth: 0 }}>
                      <span className="bio-organelle-card__head">
                        <strong>
                          {org.order ? `${org.order}. ` : ""}
                          {org.name}
                        </strong>
                        {org.sector && <span className="small mut">
                          {b.sectorLabel} : {SECTOR_LABELS[org.sector]}
                        </span>}
                      </span>
                      <span className="small" style={{ display: "block", marginTop: 3 }}>
                        {selected ? org.role : `${org.role.slice(0, 96)}${org.role.length > 96 ? "…" : ""}`}
                      </span>
                      {selected && (org.functions ?? []).length > 0 && (
                        <ul className="bio-organelle-card__functions">
                          {(org.functions ?? []).map((f) => (
                            <li key={f}>{f}</li>
                          ))}
                        </ul>
                      )}
                      <span className="bio-organelle-card__facts">
                        {org.realSizeNote && (
                          <span>
                            {b.realSizePrefix} : {org.realSizeNote}
                          </span>
                        )}
                        {selected && org.abstractionNote && (
                          <span>
                            {b.abstractionPrefix} : {org.abstractionNote}
                          </span>
                        )}
                        {selected && partnerNames.length > 0 && (
                          <span>
                            {b.partnersPrefix} : {partnerNames.join(", ")}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <BioDisclosureCard disclosure={cell.disclosure} />
          </div>
        </div>

        <Panel title={b.compareTitle} className="stack">
          <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
            {CELL_MODELS.filter((c) => c.id !== cell.id).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn btn--sm ${compareId === c.id ? "btn--primary" : ""}`}
                onClick={() => setCompareId(compareId === c.id ? null : c.id)}
              >
                {c.title.split(" (")[0]}
              </button>
            ))}
          </div>
          {compareCell ? (
            <div className="bio-compare">
              {[cell, compareCell].map((c) => {
                const ids = new Set(c.organelles.map((o) => o.id));
                return (
                  <div key={c.id} className="bio-compare__col">
                    <h4>{c.title}</h4>
                    <p className="small mut" style={{ marginTop: 0 }}>
                      {c.subtitle}
                    </p>
                    <p className="small" style={{ margin: "0 0 6px" }}>
                      {c.dimensionsNote ?? c.scaleNote}
                    </p>
                    <ul className="small" style={{ margin: 0, paddingLeft: 16 }}>
                      {c.organelles.map((o) => (
                        <li key={o.id}>{o.name}</li>
                      ))}
                    </ul>
                    <p className="bio-compare__missing" style={{ margin: "6px 0 0" }}>
                      {c.id === cell.id ? b.compareReference : `${b.compareMissing} :`}
                      {c.id !== cell.id && (
                        <>
                          {" "}
                          {cell.organelles
                            .filter((o) => !ids.has(o.id))
                            .map((o) => o.name)
                            .join(", ") || "aucun"}
                        </>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="small mut" style={{ margin: 0 }}>
              {b.compareHint}
            </p>
          )}
        </Panel>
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
                onClick={() => downloadText("nexus-lab-bdna-idealized-10pb.pdb", bdnaPdb, "chemical/x-pdb")}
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
              fallback={<Viewer2D sdf={bdnaSdf} controls />}
            />
          ) : (
            <Viewer2D sdf={bdnaSdf} controls />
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
        </>
      )}
    </div>
  );
}