import { useDeferredValue, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, EmptyState, Notice, SearchInput } from "@/components/ui";
import { fmtDate, fmtNumber, useDict } from "@/i18n";
import {
  applyFilters,
  CATEGORY_CSS,
  CATEGORY_ORDER,
  elementRepository,
  gridPosition,
  type ElementFilters,
} from "@/scientific/elementRepository";
import type { ChemicalElement } from "@nexus-lab/domain";
import { usePreferences } from "@/app/PreferencesContext";
import { useMediaQuery } from "@/services/network";
import { compareStore, useCompareSelection } from "./compareStore";
import "./atoms.css";

const STATES = ["Solid", "Liquid", "Gas"] as const;

export default function PeriodicTablePage() {
  const d = useDict();
  const navigate = useNavigate();
  const { prefs, update } = usePreferences();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [filters, setFilters] = useState<ElementFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const compare = useCompareSelection();

  const all = elementRepository.all();
  const matching = useMemo(() => applyFilters(elementRepository.search(deferredQuery), filters), [deferredQuery, filters]);
  const matchSet = useMemo(() => new Set(matching.map((e) => e.atomicNumber)), [matching]);
  const isFiltering = deferredQuery.trim() !== "" || Object.values(filters).some(Boolean);
  // « auto » : grille sur écran large, liste sur téléphone — aucun tableau à défilement horizontal imposé (cahier des charges §2.3).
  const wide = useMediaQuery("(min-width: 720px)");
  const view: "grid" | "list" = prefs.elementsView === "auto" ? (wide ? "grid" : "list") : prefs.elementsView;

  const setFilter = <K extends keyof ElementFilters>(k: K, v: ElementFilters[K]) =>
    setFilters((f) => ({ ...f, [k]: f[k] === v ? null : v }));

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">Module 01 — Atom Core</div>
          <h1>{d.elements.title}</h1>
          <p>{d.elements.subtitle}</p>
        </div>
        <div className="row">
          <div className="seg" role="group" aria-label="Affichage">
            <button type="button" className={`seg__btn ${view === "grid" ? "seg__btn--on" : ""}`} aria-pressed={view === "grid"} onClick={() => void update({ elementsView: "grid" })}>
              <Icon name="grid" size={16} /> {d.elements.viewGrid}
            </button>
            <button type="button" className={`seg__btn ${view === "list" ? "seg__btn--on" : ""}`} aria-pressed={view === "list"} onClick={() => void update({ elementsView: "list" })}>
              <Icon name="list" size={16} /> {d.elements.viewList}
            </button>
          </div>
        </div>
      </header>

      <div className="row" style={{ marginBottom: 12 }}>
        <SearchInput value={query} onChange={setQuery} placeholder={d.elements.searchPlaceholder} label={d.actions.search} />
        <button type="button" className="btn" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
          {d.elements.filters}
          {isFiltering ? <Badge tone="cy">{matching.length}</Badge> : null}
        </button>
        {isFiltering ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setQuery("");
              setFilters({});
            }}
          >
            {d.actions.reset}
          </button>
        ) : null}
      </div>

      {showFilters && (
        <div className="panel filters" style={{ marginBottom: 12 }}>
          <div className="filters__group">
            <span className="filters__label">{d.elements.category}</span>
            <div className="chips">
              {CATEGORY_ORDER.map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={filters.category === c} onClick={() => setFilter("category", c)}>
                  <span className="chip__swatch" style={{ background: `var(--cat-${CATEGORY_CSS[c]})` }} />
                  {d.elements.categoryLabel[c] ?? c}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__group">
            <span className="filters__label">{d.elements.state}</span>
            <div className="chips">
              {STATES.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={filters.state === s} onClick={() => setFilter("state", s)}>
                  {d.elements.stateLabel[s]}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__group">
            <span className="filters__label">{d.elements.period}</span>
            <div className="chips">
              {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                <button key={p} type="button" className="chip" aria-pressed={filters.period === p} onClick={() => setFilter("period", p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__group">
            <span className="filters__label">{d.elements.group}</span>
            <div className="chips">
              {Array.from({ length: 18 }, (_, i) => i + 1).map((g) => (
                <button key={g} type="button" className="chip" aria-pressed={filters.group === g} onClick={() => setFilter("group", g)}>
                  {g}
                </button>
              ))}
            </div>
          </div>
          <div className="filters__group">
            <span className="filters__label">{d.elements.block}</span>
            <div className="chips">
              {(["s", "p", "d", "f"] as const).map((b) => (
                <button key={b} type="button" className="chip" aria-pressed={filters.block === b} onClick={() => setFilter("block", b)}>
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {matching.length === 0 ? (
        <EmptyState title={d.status.noResults} icon="search">
          <p className="small">« {deferredQuery} »</p>
        </EmptyState>
      ) : view === "grid" ? (
        <>
          <p className="mut small hide-desktop">← Faites défiler horizontalement pour parcourir le tableau →</p>
          <div className="pt-scroll scroll-x">
            <div className="pt-grid" role="grid" aria-label={d.elements.title}>
              {all.map((el) => {
                const pos = gridPosition(el);
                const dim = isFiltering && !matchSet.has(el.atomicNumber);
                return (
                  <ElementTile
                    key={el.atomicNumber}
                    el={el}
                    row={pos.row}
                    col={pos.col}
                    dim={dim}
                    selected={compare.includes(el.atomicNumber)}
                    onOpen={() => navigate(`/elements/${el.atomicNumber}`)}
                  />
                );
              })}
              <div className="pt-label" style={{ gridRow: 9, gridColumn: 2 }}>
                {d.elements.lanthanides}
              </div>
              <div className="pt-label" style={{ gridRow: 10, gridColumn: 2 }}>
                {d.elements.actinides}
              </div>
            </div>
          </div>
          <Legend />
        </>
      ) : (
        <div className="panel" style={{ padding: 0 }}>
          <ul className="el-list">
            {matching.map((el) => (
              <li key={el.atomicNumber}>
                <Link to={`/elements/${el.atomicNumber}`} className="el-list__row">
                  <span className="el-list__z mono">{el.atomicNumber}</span>
                  <span className="el-list__sym" style={{ color: `var(--cat-${CATEGORY_CSS[el.category ?? ""] ?? "unknown"})` }}>
                    {el.symbol}
                  </span>
                  <span className="el-list__name">
                    {el.nameFr} <span className="mut small">({el.name})</span>
                  </span>
                  <span className="mut small">{el.category ? d.elements.categoryLabel[el.category] ?? el.category : "—"}</span>
                  <span className="mono small">{el.atomicWeight !== null ? fmtNumber(el.atomicWeight, 4) : "—"}</span>
                  <Icon name="chevron-right" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <CompareTray />

      <p className="mut small" style={{ marginTop: 14 }}>
        {d.elements.dataSource} {fmtDate(elementRepository.dataset.retrievedAt)} ·{" "}
        <a href={elementRepository.dataset.source.url} target="_blank" rel="noopener noreferrer">
          PubChem <Icon name="external" size={11} />
        </a>
      </p>
    </div>
  );
}

function ElementTile({
  el,
  row,
  col,
  dim,
  selected,
  onOpen,
}: {
  el: ChemicalElement;
  row: number;
  col: number;
  dim: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const d = useDict();
  const cat = el.category ? d.elements.categoryLabel[el.category] ?? el.category : "";
  const css = CATEGORY_CSS[el.category ?? ""] ?? "unknown";
  return (
    <button
      type="button"
      role="gridcell"
      className={`tile tile--${css} ${dim ? "tile--dim" : ""} ${selected ? "tile--selected" : ""}`}
      style={{ gridRow: row, gridColumn: col }}
      onClick={onOpen}
      aria-label={`${el.nameFr} (${el.symbol}), ${d.elements.atomicNumber} ${el.atomicNumber}, ${cat}`}
      title={`${el.nameFr} — ${cat}`}
    >
      <span className="tile__z">{el.atomicNumber}</span>
      <span className="tile__sym">{el.symbol}</span>
      <span className="tile__name">{el.nameFr}</span>
      {selected && <span className="tile__check" aria-hidden="true">✓</span>}
    </button>
  );
}

function Legend() {
  const d = useDict();
  return (
    <div className="legend" aria-label={d.elements.legend}>
      {CATEGORY_ORDER.map((c) => (
        <span key={c} className="legend__item">
          <span className="chip__swatch" style={{ background: `var(--cat-${CATEGORY_CSS[c]})` }} />
          {d.elements.categoryLabel[c] ?? c}
        </span>
      ))}
    </div>
  );
}

export function CompareTray() {
  const d = useDict();
  const compare = useCompareSelection();
  if (compare.length === 0) return null;
  return (
    <div className="compare-tray panel" role="region" aria-label={d.elements.compareTray}>
      <div className="row between">
        <div className="row">
          <strong>{d.elements.compareTray}</strong>
          {compare.map((z) => {
            const el = elementRepository.byAtomicNumber(z);
            if (!el) return null;
            return (
              <span key={z} className="badge badge--cy">
                {el.symbol}
                <button type="button" className="badge__x" onClick={() => compareStore.remove(z)} aria-label={`${d.actions.remove} ${el.nameFr}`}>
                  ×
                </button>
              </span>
            );
          })}
          <span className="mut small">
            {compare.length}/{compareStore.max}
          </span>
        </div>
        <div className="row">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => compareStore.clear()}>
            {d.actions.clear}
          </button>
          {compare.length < 2 ? (
            // Un lien désactivé restait cliquable et menait à une page vide : on affiche un
            // bouton réellement inactif tant que deux éléments ne sont pas sélectionnés.
            <button type="button" className="btn btn--sm" disabled title={d.elements.compareHint}>
              <Icon name="compare" size={16} /> {d.actions.compare}
            </button>
          ) : (
            <Link to="/elements/comparer" className="btn btn--primary btn--sm">
              <Icon name="compare" size={16} /> {d.actions.compare}
            </Link>
          )}
        </div>
      </div>
      {compare.length < 2 && <Notice kind="info">{d.elements.compareHint}</Notice>}
    </div>
  );
}
