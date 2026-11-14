import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { EmptyState, Notice, Panel, StatusBadge } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { CATEGORY_CSS, elementRepository } from "@/scientific/elementRepository";
import { electronShells } from "@/scientific/electrons";
import type { ChemicalElement } from "@/scientific/types";
import { compareStore, useCompareSelection } from "./compareStore";
import "./atoms.css";

type Row = { label: string; unit?: string; status: "database" | "computed"; get: (e: ChemicalElement) => string | number | null };

export default function ElementComparePage() {
  const d = useDict();
  const selection = useCompareSelection();
  const elements = selection.map((z) => elementRepository.byAtomicNumber(z)).filter((e): e is ChemicalElement => Boolean(e));

  const rows: Row[] = [
    { label: d.elements.atomicNumber, status: "database", get: (e) => e.atomicNumber },
    { label: d.elements.atomicWeight, unit: "u", status: "database", get: (e) => e.atomicWeightRaw },
    { label: d.elements.category, status: "database", get: (e) => (e.category ? d.elements.categoryLabel[e.category] ?? e.category : null) },
    { label: d.elements.group, status: "computed", get: (e) => e.group },
    { label: d.elements.period, status: "computed", get: (e) => e.period },
    { label: d.elements.block, status: "computed", get: (e) => e.block },
    { label: d.elements.standardState, status: "database", get: (e) => (e.standardState ? d.elements.stateLabel[e.standardState] ?? e.standardState : null) },
    { label: d.elements.meltingPoint, unit: "K", status: "database", get: (e) => e.meltingPoint_K },
    { label: d.elements.boilingPoint, unit: "K", status: "database", get: (e) => e.boilingPoint_K },
    { label: d.elements.density, unit: "g/cm³", status: "database", get: (e) => e.density_g_cm3 },
    { label: d.elements.electronegativity, status: "database", get: (e) => e.electronegativity },
    { label: d.elements.atomicRadius, unit: "pm", status: "database", get: (e) => e.atomicRadius_pm },
    { label: d.elements.ionizationEnergy, unit: "eV", status: "database", get: (e) => e.ionizationEnergy_eV },
    { label: d.elements.electronAffinity, unit: "eV", status: "database", get: (e) => e.electronAffinity_eV },
    { label: d.elements.oxidationStates, status: "database", get: (e) => e.oxidationStates },
    { label: d.elements.electronConfiguration, status: "database", get: (e) => e.electronConfiguration },
    {
      label: d.elements.shells,
      status: "computed",
      get: (e) => {
        if (!e.electronConfiguration) return null;
        const r = electronShells(e.electronConfiguration);
        return r.ok ? r.value.shells.join(" · ") : null;
      },
    },
    { label: d.elements.yearDiscovered, status: "database", get: (e) => (e.yearDiscovered === "Ancient" ? "Antiquité" : e.yearDiscovered) },
  ];

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">Module 01 — Atom Core</div>
          <h1>{d.elements.compareTray}</h1>
          <p>{d.elements.compareHint}</p>
        </div>
        <div className="row">
          <Link to="/elements" className="btn btn--ghost">
            <Icon name="chevron-left" size={16} /> {d.elements.title}
          </Link>
          {elements.length > 0 && (
            <button type="button" className="btn" onClick={() => compareStore.clear()}>
              {d.actions.clear}
            </button>
          )}
        </div>
      </header>

      {elements.length < 2 ? (
        <EmptyState title={d.elements.compareEmpty} icon="compare">
          <p className="small">{d.elements.compareHint}</p>
          <Link to="/elements" className="btn btn--primary" style={{ marginTop: 8 }}>
            {d.elements.title}
          </Link>
        </EmptyState>
      ) : (
        <Panel>
          <div className="scroll-x">
            <table className="table compare-table">
              <thead>
                <tr>
                  <th scope="col">{d.elements.sheet}</th>
                  {elements.map((e) => (
                    <th key={e.atomicNumber} scope="col">
                      <div className="row" style={{ gap: 6 }}>
                        <Link to={`/elements/${e.atomicNumber}`} style={{ color: `var(--cat-${CATEGORY_CSS[e.category ?? ""] ?? "unknown"})`, fontFamily: "var(--ft)", fontSize: 18 }}>
                          {e.symbol}
                        </Link>
                        <span style={{ textTransform: "none", letterSpacing: 0 }}>{e.nameFr}</span>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => compareStore.remove(e.atomicNumber)} aria-label={`${d.actions.remove} ${e.nameFr}`}>
                          <Icon name="x" size={14} />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">
                      <div className="stack" style={{ gap: 4 }}>
                        <span>{r.label}{r.unit ? <span className="prop__unit">({r.unit})</span> : null}</span>
                        <StatusBadge status={r.status} />
                      </div>
                    </th>
                    {elements.map((e) => {
                      const v = r.get(e);
                      return (
                        <td key={e.atomicNumber} className={v === null ? "prop__value--na" : "mono"}>
                          {v === null ? d.status.noData : typeof v === "number" ? fmtNumber(v, 6) : v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Notice kind="info">{d.provenance.externalData} : PubChem Periodic Table. Les lignes « Calculé » sont dérivées par NEXUS LAB.</Notice>
        </Panel>
      )}
    </div>
  );
}
