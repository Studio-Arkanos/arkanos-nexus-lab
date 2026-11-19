import { useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, EmptyState, Formula, Notice, SearchInput } from "@/components/ui";
import { fmtDate, fmtNumber, useDict } from "@/i18n";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import { MolarMassCalculator } from "./MolarMassCalculator";
import "./molecules.css";

export default function MoleculeLibraryPage() {
  const d = useDict();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const [category, setCategory] = useState<string | null>(null);
  const categories = moleculeRepository.categories();
  const results = useMemo(() => moleculeRepository.search(deferred, category), [deferred, category]);
  const total = moleculeRepository.all().length;

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">Module 02 — Molecule Studio</div>
          <h1>{d.molecules.title}</h1>
          <p>{d.molecules.subtitle}</p>
        </div>
        <div className="row">
          <Badge tone="cy">
            {total} {d.molecules.count}
          </Badge>
          <Link to="/molecules/atelier" className="btn btn--primary">
            <Icon name="molecule" size={16} /> {d.molecules.studio.openButton}
          </Link>
        </div>
      </header>

      <div className="row" style={{ marginBottom: 10 }}>
        <SearchInput value={query} onChange={setQuery} placeholder={d.molecules.searchPlaceholder} label={d.actions.search} />
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        <button type="button" className="chip" aria-pressed={category === null} onClick={() => setCategory(null)}>
          {d.molecules.all}
        </button>
        {categories.map((c) => (
          <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(category === c ? null : c)}>
            {d.molecules.categoryLabel[c] ?? c}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <EmptyState title={d.status.noResults} icon="search">
          <p className="small">« {deferred} »</p>
          <p className="small mut">{d.molecules.remoteSearchHint}</p>
        </EmptyState>
      ) : (
        <ul className="mol-grid">
          {results.map((m) => (
            <li key={m.id}>
              <Link to={`/molecules/${m.id}`} className="mol-card">
                <div className="mol-card__head">
                  <span className="mol-card__name">{m.nameFr}</span>
                  <span className="row" style={{ gap: 4 }}>
                    {m.has3d ? (
                      <Badge
                        tone={(m.sdf3dOrigin ?? "pubchem-conformer") === "pubchem-conformer" ? "cy" : "ok"}
                        title={
                          m.sdf3dOrigin === "nexus-diatomic-from-measured-re"
                            ? d.molecules.viewer3d.originDiatomic
                            : m.sdf3dOrigin === "nexus-unit-cell-from-measured-lattice"
                              ? d.molecules.viewer3d.originLattice
                              : d.molecules.viewer3d.originPubchem
                        }
                      >
                        {(m.sdf3dOrigin ?? "pubchem-conformer") === "pubchem-conformer" ? "3D" : d.molecules.badge3dConstructed}
                      </Badge>
                    ) : (
                      <Badge>2D</Badge>
                    )}
                  </span>
                </div>
                <div className="mol-card__formula">
                  <Formula value={m.formula} />
                </div>
                <div className="mol-card__meta mut small">
                  <span>{m.molecularWeight !== null ? `${fmtNumber(m.molecularWeight, 3)} g/mol` : d.status.noData}</span>
                  <span>{d.molecules.categoryLabel[m.category] ?? m.category}</span>
                </div>
                <div className="mono mut small" style={{ marginTop: 4 }}>
                  CID {m.cid} <Icon name="chevron-right" size={12} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div style={{ marginTop: 18 }}>
        <MolarMassCalculator />
      </div>

      <div style={{ marginTop: 14 }}>
        <Notice kind="info">
          <div className="row between" style={{ gap: 10, flexWrap: "wrap" }}>
            <span>
              {d.molecules.editorSoon} {d.molecules.remoteSearchHint}
            </span>
            <Link to="/molecules/atelier" className="btn btn--sm">
              <Icon name="molecule" size={15} /> {d.molecules.studio.openButton}
            </Link>
          </div>
        </Notice>
      </div>
      <p className="mut small" style={{ marginTop: 12 }}>
        {d.provenance.externalData} : PubChem (NCBI/NLM), bibliothèque générée le {fmtDate(moleculeRepository.index.generatedAt)}.
      </p>
    </div>
  );
}
