/**
 * Galerie de l'Atlas biologique : catalogue, recherche, filtres, provenance, ressources en attente.
 *
 * Principe de conception : **la provenance est visible au même niveau que l'image**, pas cachée dans
 * une page « mentions légales ». Toute illustration affichée porte sa licence, son auteur et un lien
 * vers sa source. Une ressource dont la licence n'est pas vérifiée n'est pas affichée du tout — elle
 * apparaît dans la liste « en attente de vérification », avec la raison.
 */
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel } from "@/components/ui";
import { useDict } from "@/i18n";
import {
  ATLAS_PENDING,
  ATLAS_RESOURCES,
  ATLAS_RETRIEVED_AT,
  atlasLicense,
  atlasResource,
  atlasTotalBytes,
  loadAtlasSvg,
  searchAtlas,
  type AtlasResource,
  type LicenseId,
} from "./atlasCatalog";
import { AtlasSvgViewer } from "./AtlasSvgViewer";
import "../atlas.css";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Kio`;
  return `${(n / (1024 * 1024)).toFixed(1)} Mio`;
}

/** Fiche de provenance d'une ressource : licence, auteur, source, qualité scientifique. */
function ProvenanceCard({ resource }: { resource: AtlasResource }) {
  const d = useDict();
  const s = d.biolab.atlas.provenance;
  const license = atlasLicense(resource.licenseId);

  return (
    <div className="atlas-provenance">
      <div className="atlas-provenance__row">
        <span className="small mut">{s.license}</span>
        <span className="small">
          {license?.name ?? resource.licenseId}
          {license?.url && (
            <>
              {" · "}
              <a href={license.url} target="_blank" rel="noopener noreferrer">
                {s.licenseText}
              </a>
            </>
          )}
        </span>
      </div>
      <div className="atlas-provenance__row">
        <span className="small mut">{s.author}</span>
        <span className="small">{resource.author}</span>
      </div>
      <div className="atlas-provenance__row">
        <span className="small mut">{s.source}</span>
        <span className="small">
          <a href={resource.sourceUrl} target="_blank" rel="noopener noreferrer">
            {resource.sourceName}
          </a>
        </span>
      </div>
      <div className="atlas-provenance__row">
        <span className="small mut">{s.verifiedOn}</span>
        <span className="small mono">{resource.licenseVerifiedAt}</span>
      </div>
      <div className="atlas-provenance__row">
        <span className="small mut">{s.quality}</span>
        <span className="small">{s.qualityLabels[resource.scientificQuality]}</span>
      </div>
      <div className="atlas-provenance__row">
        <span className="small mut">{s.filesize}</span>
        <span className="small mono">
          {resource.format} · {formatBytes(resource.bytes)}
        </span>
      </div>
      <p className="small mut" style={{ margin: "8px 0 0" }}>
        <strong>{s.credit}</strong> {resource.attribution}
      </p>
      <p className="small mut" style={{ margin: "4px 0 0" }}>
        <strong>{s.limits}</strong> {resource.notesFr}
      </p>
      <details className="small" style={{ marginTop: 6 }}>
        <summary>{s.howVerified}</summary>
        <p className="mut" style={{ margin: "4px 0 0" }}>
          {resource.licenseVerifiedHow}
        </p>
      </details>
    </div>
  );
}

export function AtlasGallery({ structureKey }: { structureKey?: string }) {
  const d = useDict();
  const s = d.biolab.atlas;
  const [query, setQuery] = useState("");
  const [licenseFilter, setLicenseFilter] = useState<LicenseId | "">("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [raw, setRaw] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [showPending, setShowPending] = useState(false);

  // Filtre par organite : il ne s'applique que s'il donne **au moins un résultat**. Sinon la
  // galerie s'ouvrirait vide sur un organite sans ressource (la membrane par exemple), ce qui se lit
  // comme une panne. On retombe alors sur le catalogue complet, en le disant explicitement.
  const byStructure = useMemo(
    () => (structureKey ? searchAtlas({ text: query, licenseId: licenseFilter || undefined, structureKey }) : null),
    [query, licenseFilter, structureKey],
  );
  const fallback = byStructure !== null && byStructure.length === 0;
  const results = useMemo(
    () =>
      fallback
        ? searchAtlas({ text: query, licenseId: licenseFilter || undefined })
        : (byStructure ?? searchAtlas({ text: query, licenseId: licenseFilter || undefined })),
    [fallback, byStructure, query, licenseFilter],
  );

  const selected = selectedId ? atlasResource(selectedId) : null;

  // Chargement paresseux : le SVG n'est récupéré qu'à la sélection, puis reste en mémoire.
  useEffect(() => {
    if (!selectedId) {
      setRaw(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    setRaw(null);
    void (async () => {
      const content = await loadAtlasSvg(selectedId);
      if (cancelled) return;
      setLoading(false);
      if (content) setRaw(content);
      else setLoadError(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  useEffect(() => {
    // La sélection survit à un changement de filtre seulement si la ressource reste visible.
    if (selectedId && !results.some((r) => r.id === selectedId)) setSelectedId(null);
  }, [results, selectedId]);

  return (
    <div className="stack">
      <Notice kind="info">{s.catalogueNotice}</Notice>

      <Panel title={s.libraryTitle} notch>
        <div className="atlas-filters">
          <div className="atlas-field">
            <label htmlFor="atlas-q" className="small mut">
              {s.searchLabel}
            </label>
            <input
              id="atlas-q"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={s.searchPlaceholder}
            />
          </div>
          <div className="atlas-field">
            <label htmlFor="atlas-lic" className="small mut">
              {s.licenseFilter}
            </label>
            <select
              id="atlas-lic"
              className="select"
              value={licenseFilter}
              onChange={(e) => setLicenseFilter(e.target.value as LicenseId | "")}
            >
              <option value="">{s.allLicenses}</option>
              <option value="cc0-1.0">CC0 1.0</option>
              <option value="cc-by-3.0">CC BY 3.0</option>
            </select>
          </div>
        </div>

        <p className="small mut" style={{ margin: "10px 0" }}>
          {s.catalogueStats
            .replace("{n}", String(ATLAS_RESOURCES.length))
            .replace("{size}", formatBytes(atlasTotalBytes()))
            .replace("{date}", ATLAS_RETRIEVED_AT)}
        </p>

        {fallback && <p className="small mut">{s.structureFallback}</p>}

        {results.length === 0 ? (
          <p className="mut small">{s.noResult}</p>
        ) : (
          <div className="atlas-grid">
            {results.map((r) => {
              const license = atlasLicense(r.licenseId);
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`atlas-card ${r.id === selectedId ? "atlas-card--active" : ""}`}
                  onClick={() => setSelectedId(r.id)}
                  aria-pressed={r.id === selectedId}
                >
                  <strong className="small">{r.title}</strong>
                  <span className="mut small">{r.author}</span>
                  <div className="row" style={{ flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                    <Badge tone={r.licenseId === "cc0-1.0" ? "ok" : "cy"}>
                      {r.licenseId === "cc0-1.0" ? "CC0" : (license?.name ?? r.licenseId)}
                    </Badge>
                    <Badge>{r.format}</Badge>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      {selected && (
        <Panel
          title={selected.title}
          notch
          action={
            <button type="button" className="btn btn--sm" onClick={() => setSelectedId(null)}>
              <Icon name="x" size={14} /> {s.closeAction}
            </button>
          }
        >
          {loading && <p className="mut small">{s.loading}</p>}
          {loadError && <Notice kind="warn">{s.loadError}</Notice>}
          {raw && <AtlasSvgViewer resource={selected} raw={raw} />}
          <ProvenanceCard resource={selected} />
        </Panel>
      )}

      <Panel
        title={s.pendingTitle}
        action={
          <button type="button" className="btn btn--sm" onClick={() => setShowPending((v) => !v)}>
            {showPending ? s.hidePending : s.showPending}
          </button>
        }
      >
        <p className="small mut" style={{ marginTop: 0 }}>
          {s.pendingIntro}
        </p>
        {showPending && (
          <ul className="stack" style={{ paddingLeft: 18, margin: 0 }}>
            {ATLAS_PENDING.map((p) => (
              <li key={p.id} className="small">
                <strong>{p.title}</strong> —{" "}
                <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">
                  {p.sourceName}
                </a>
                <p className="mut" style={{ margin: "4px 0" }}>
                  {p.reasonFr}
                </p>
                <p className="mut" style={{ margin: 0 }}>
                  <strong>{s.pendingNext}</strong> {p.nextStepFr}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
