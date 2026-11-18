import { useMemo, useState } from "react";
import {
  CURATED_MATERIALS,
  type CrystalSystemKey,
  type MaterialCategory,
  type MaterialRecord,
  type SourcedValue,
} from "@nexus-lab/materials-engine";
import { Icon } from "@/components/Icon";
import { Badge, Formula, Notice, Panel, SourceList, StatusBadge, downloadText } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";

const CATEGORY_LABELS: Record<MaterialCategory, string> = {
  metal: "Métal",
  semiconductor: "Semi-conducteur",
  ceramic: "Céramique",
  polymer: "Polymère",
  composite: "Composite",
};

const LATTICE_SHORT_LABELS: Record<CrystalSystemKey, string> = {
  sc: "CS",
  bcc: "CC",
  fcc: "CFC",
  diamond: "Diamant",
  hcp: "HC",
  rocksalt: "Halite",
};

function formatScalar(val: number, decimals: number): string {
  if (val !== 0 && (Math.abs(val) < 0.001 || Math.abs(val) >= 1e5)) {
    return val.toExponential(2).replace(".", ",");
  }
  return fmtNumber(val, decimals);
}

function renderSourcedValue(p: SourcedValue<number | string>, decimals = 2): string {
  if (p.value === null) return "Donnée indisponible / sans objet";
  const formatted = typeof p.value === "number" ? formatScalar(p.value, decimals) : p.value;
  return `${formatted}${p.unit ? ` ${p.unit}` : ""}`;
}

export function MaterialsCatalogTab({
  onExploreLattice,
}: {
  onExploreLattice: (materialId: string) => void;
}) {
  const d = useDict();
  const m = d.materials;

  const [category, setCategory] = useState<MaterialCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(CURATED_MATERIALS[0]!.id);
  const [compareIds, setCompareIds] = useState<string[]>(["cuivre", "titane-alpha"]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURATED_MATERIALS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.nameFr.toLowerCase().includes(q) ||
        item.formulaDisplay.toLowerCase().includes(q) ||
        item.crystalDescription.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const current: MaterialRecord = useMemo(
    () => CURATED_MATERIALS.find((x) => x.id === selectedId) ?? CURATED_MATERIALS[0]!,
    [selectedId],
  );

  const comparedMaterials = useMemo(
    () => compareIds.map((id) => CURATED_MATERIALS.find((x) => x.id === id)).filter(Boolean) as MaterialRecord[],
    [compareIds],
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const propRows = (mat: MaterialRecord): Array<{
    key: string;
    label: string;
    prop: SourcedValue<number | string>;
    decimals: number;
  }> => [
    { key: "density", label: m.propLabels.density, prop: mat.properties.density_g_cm3, decimals: 3 },
    {
      key: "transition",
      label: `${mat.properties.meltingOrTransition_K.transitionLabel}`,
      prop: mat.properties.meltingOrTransition_K,
      decimals: 2,
    },
    { key: "young", label: m.propLabels.youngsModulus, prop: mat.properties.youngsModulus_GPa, decimals: 1 },
    { key: "therm", label: m.propLabels.thermalConductivity, prop: mat.properties.thermalConductivity_W_mK, decimals: 2 },
    { key: "elec", label: m.propLabels.electricalResistivity, prop: mat.properties.electricalResistivity_Ohm_m, decimals: 3 },
    { key: "hard", label: m.propLabels.hardness, prop: mat.properties.hardness, decimals: 1 },
  ];

  return (
    <div className="stack">
      <Notice kind="info">{m.catalog.boundaryNotice}</Notice>

      <div className="mat-layout">
        <Panel title={`${m.catalog.listTitle} (${filtered.length}/${CURATED_MATERIALS.length})`} className="stack">
          <div className="field">
            <label htmlFor="mat-search">{d.actions.search}</label>
            <input
              id="mat-search"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={m.catalog.searchPlaceholder}
            />
          </div>
          <div className="field">
            <label htmlFor="mat-cat">{m.catalog.familyFilter}</label>
            <select
              id="mat-cat"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory | "all")}
            >
              <option value="all">{d.molecules.all}</option>
              {(Object.keys(CATEGORY_LABELS) as MaterialCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="mat-list">
            {filtered.length === 0 ? (
              <p className="mut small">{d.status.noResults}</p>
            ) : (
              filtered.map((item) => {
                const active = item.id === current.id;
                const inCompare = compareIds.includes(item.id);
                return (
                  <div key={item.id} className={`mat-card ${active ? "mat-card--active" : ""}`}>
                    <button
                      type="button"
                      className="mat-card__btn"
                      onClick={() => setSelectedId(item.id)}
                      aria-pressed={active}
                    >
                      <div className="row between" style={{ gap: 6 }}>
                        <strong>{item.nameFr}</strong>
                        <Badge tone={item.crystalLattice ? "cy" : "am"}>
                          {item.crystalLattice ? LATTICE_SHORT_LABELS[item.crystalLattice.system] : item.structureKind}
                        </Badge>
                      </div>
                      <div className="row between mut small">
                        <span>
                          <Formula value={item.formulaDisplay} /> · {CATEGORY_LABELS[item.category]}
                        </span>
                        <span className="mono">{renderSourcedValue(item.properties.density_g_cm3, 2)}</span>
                      </div>
                    </button>
                    <label className="row small mut" style={{ gap: 6, cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={inCompare}
                        onChange={() => toggleCompare(item.id)}
                      />
                      <span>{m.catalog.compareToggle}</span>
                    </label>
                  </div>
                );
              })
            )}
          </div>
        </Panel>

        <div className="stack">
          <Panel
            title={current.nameFr}
            action={
              <div className="row" style={{ gap: 8 }}>
                {current.crystalLattice && (
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onExploreLattice(current.id)}
                  >
                    <Icon name="cube" size={15} /> {m.catalog.openCrystal3d}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() =>
                    downloadText(`nexus-lab-materiau-${current.id}.json`, JSON.stringify(current, null, 2))
                  }
                >
                  <Icon name="download" size={15} /> JSON
                </button>
              </div>
            }
            className="stack"
          >
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              <Badge tone="cy">{CATEGORY_LABELS[current.category]}</Badge>
              <Badge tone={current.crystalLattice ? "ok" : "am"}>
                {current.crystalLattice ? `Maille : ${current.crystalLattice.systemLabel}` : "Sans maille périodique unique"}
              </Badge>
            </div>

            <p className="small" style={{ margin: 0 }}>
              <strong>Désignation :</strong> <Formula value={current.formulaDisplay} /> · {current.summary}
            </p>
            <p className="mut small" style={{ margin: 0 }}>{current.crystalDescription}</p>

            {current.crystalLattice && (
              <Notice kind="info">
                Paramètres cristallographiques de référence ({current.crystalLattice.spaceGroup}) :{" "}
                <code>
                  a = {current.crystalLattice.a_A} Å
                  {current.crystalLattice.c_A ? `, c = ${current.crystalLattice.c_A} Å` : ""}
                </code>{" "}
                — {current.crystalLattice.conditions}.
              </Notice>
            )}

            <div className="props">
              {propRows(current).map(({ key, label, prop, decimals }) => (
                <div className="prop" key={key}>
                  <div className="prop__label">{label}</div>
                  <div className={`prop__value ${prop.value === null ? "prop__value--na" : ""}`}>
                    {renderSourcedValue(prop, decimals)}
                    {prop.conditions && (
                      <span className="mut small" style={{ display: "block", fontFamily: "var(--fb)" }}>
                        {prop.conditions}
                      </span>
                    )}
                    {prop.note && (
                      <span className="mut small" style={{ display: "block", fontFamily: "var(--fb)" }}>
                        {prop.note}
                      </span>
                    )}
                  </div>
                  <div>
                    <StatusBadge status={prop.status} />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div className="kicker">Repères pédagogiques</div>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {current.pedagogicalNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="kicker">{m.catalog.limitsTitle}</div>
              <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                {current.safetyAndLimits.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="kicker">{d.provenance.source}s</div>
              <SourceList sources={current.sources} />
            </div>
          </Panel>

          <Panel title={`${m.catalog.comparatorTitle} (${comparedMaterials.length}/3)`} className="stack">
            {comparedMaterials.length === 0 ? (
              <p className="mut small" style={{ margin: 0 }}>{m.catalog.comparatorEmpty}</p>
            ) : (
              <div className="mat-compare-wrap">
                <table className="mat-table">
                  <thead>
                    <tr>
                      <th>{m.catalog.colProperty}</th>
                      {comparedMaterials.map((mat) => (
                        <th key={mat.id}>
                          {mat.nameFr}{" "}
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => toggleCompare(mat.id)}
                            aria-label={`${d.actions.remove} ${mat.nameFr}`}
                          >
                            ×
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{m.catalog.colStructure}</td>
                      {comparedMaterials.map((mat) => (
                        <td key={mat.id}>{mat.crystalLattice?.systemLabel ?? mat.structureKind}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>{m.propLabels.density}</td>
                      {comparedMaterials.map((mat) => (
                        <td key={mat.id}>
                          <span className="mono">{renderSourcedValue(mat.properties.density_g_cm3, 3)}</span>
                          <span className="mut small" style={{ display: "block" }}>{mat.properties.density_g_cm3.conditions}</span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>{m.propLabels.meltingPoint}</td>
                      {comparedMaterials.map((mat) => (
                        <td key={mat.id}>
                          <span className={mat.properties.meltingOrTransition_K.value === null ? "mut" : "mono"}>
                            {renderSourcedValue(mat.properties.meltingOrTransition_K, 1)}
                          </span>
                          <span className="mut small" style={{ display: "block" }}>
                            {mat.properties.meltingOrTransition_K.transitionLabel} · {mat.properties.meltingOrTransition_K.conditions ?? ""}
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>{m.propLabels.youngsModulus}</td>
                      {comparedMaterials.map((mat) => (
                        <td key={mat.id}>
                          <span className={mat.properties.youngsModulus_GPa.value === null ? "mut" : "mono"}>
                            {renderSourcedValue(mat.properties.youngsModulus_GPa, 1)}
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>{m.propLabels.thermalConductivity}</td>
                      {comparedMaterials.map((mat) => (
                        <td key={mat.id}>
                          <span className={mat.properties.thermalConductivity_W_mK.value === null ? "mut" : "mono"}>
                            {renderSourcedValue(mat.properties.thermalConductivity_W_mK, 2)}
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>{m.propLabels.electricalResistivity}</td>
                      {comparedMaterials.map((mat) => (
                        <td key={mat.id}>
                          <span className={mat.properties.electricalResistivity_Ohm_m.value === null ? "mut" : "mono"}>
                            {renderSourcedValue(mat.properties.electricalResistivity_Ohm_m, 3)}
                          </span>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
