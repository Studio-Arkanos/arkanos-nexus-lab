import { useMemo, useState } from "react";
import {
  DIMENSIONS_GROUPS,
  UNITS,
  convert,
  dimensionsToString,
  formatNumber,
  quantity,
  sameDimensions,
} from "@nexus-lab/physics-engine";
import { Icon } from "@/components/Icon";
import { Notice, Panel } from "@/components/ui";
import { useDict } from "@/i18n";
import "./physics.css";

/**
 * Convertisseur d'unités branché sur `dimension-v1`.
 *
 * Principe affiché à l'utilisateur : la conversion n'est pas un simple produit par un facteur, c'est
 * une **substitution d'unités vérifiée dimensionnellement**. Les unités proposées dans la liste de
 * droite sont donc filtrées à l'avance sur la dimension de la grandeur saisie : une conversion
 * impossible ne peut pas être demandée depuis l'interface.
 *
 * Aucun résultat n'est inventé : si `convert` lève une erreur de dimension, le message du moteur est
 * affiché tel quel plutôt que remplacé par un « — » muet.
 */
export function PhysicsUnitsTab() {
  const d = useDict();
  const s = d.physics.units;

  const [groupIndex, setGroupIndex] = useState(0);
  const group = DIMENSIONS_GROUPS[groupIndex]!;
  const [fromUnit, setFromUnit] = useState<string>(group.units[0]!);
  const [toUnit, setToUnit] = useState<string>(group.units[1] ?? group.units[0]!);
  const [raw, setRaw] = useState("1");

  // Quand on change de grandeur, on réaligne les unités source et cible sur le nouveau groupe :
  // sinon le sélecteur garderait une unité de longueur pour une durée.
  function selectGroup(index: number) {
    const next = DIMENSIONS_GROUPS[index]!;
    setGroupIndex(index);
    setFromUnit(next.units[0]!);
    setToUnit(next.units[1] ?? next.units[0]!);
  }

  const parsed = useMemo(() => {
    const normalized = raw.replace(",", ".").trim();
    if (normalized === "" || normalized === "-") return { ok: false as const, reason: s.emptyInput };
    const value = Number(normalized);
    if (!Number.isFinite(value)) return { ok: false as const, reason: s.invalidInput };
    return { ok: true as const, value };
  }, [raw, s.emptyInput, s.invalidInput]);

  const conversion = useMemo(() => {
    if (!parsed.ok) return { ok: false as const, reason: parsed.reason };
    try {
      const q = quantity(parsed.value, fromUnit);
      const out = convert(q, toUnit);
      return { ok: true as const, value: out.value };
    } catch (err) {
      return { ok: false as const, reason: err instanceof Error ? err.message : s.invalidInput };
    }
  }, [parsed, fromUnit, toUnit, s.invalidInput]);

  const sourceDef = UNITS[fromUnit];
  const targetDef = UNITS[toUnit];
  const compatible = sourceDef && targetDef ? sameDimensions(sourceDef.dimensions, targetDef.dimensions) : false;

  function swap() {
    setFromUnit(toUnit);
    setToUnit(fromUnit);
  }

  return (
    <div className="stack">
      <Notice kind="info">{s.banner}</Notice>

      <Panel title={s.title} notch>
        <div className="phy-units-grid">
          <div className="phy-field">
            <label htmlFor="phy-unit-group" className="small mut">
              {s.quantityLabel}
            </label>
            <select
              id="phy-unit-group"
              className="select"
              value={groupIndex}
              onChange={(e) => selectGroup(Number(e.target.value))}
            >
              {DIMENSIONS_GROUPS.map((g, i) => (
                <option key={g.label} value={i}>
                  {g.label} ({dimensionsToString(g.dimensions)})
                </option>
              ))}
            </select>
            <span className="mut small">{s.quantityHint}</span>
          </div>

          <div className="phy-field">
            <label htmlFor="phy-unit-value" className="small mut">
              {s.valueLabel}
            </label>
            <input
              id="phy-unit-value"
              className="input"
              inputMode="decimal"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="1"
            />
          </div>

          <div className="phy-field">
            <label htmlFor="phy-unit-from" className="small mut">
              {s.fromLabel}
            </label>
            <select id="phy-unit-from" className="select" value={fromUnit} onChange={(e) => setFromUnit(e.target.value)}>
              {group.units.map((u) => (
                <option key={u} value={u}>
                  {UNITS[u]?.label ?? u} ({u})
                </option>
              ))}
            </select>
          </div>

          <div className="phy-field">
            <label htmlFor="phy-unit-to" className="small mut">
              {s.toLabel}
            </label>
            <select id="phy-unit-to" className="select" value={toUnit} onChange={(e) => setToUnit(e.target.value)}>
              {group.units.map((u) => (
                <option key={u} value={u}>
                  {UNITS[u]?.label ?? u} ({u})
                </option>
              ))}
            </select>
            <button type="button" className="btn btn--sm" onClick={swap} style={{ alignSelf: "flex-start" }}>
              <Icon name="refresh" size={14} /> {s.swapAction}
            </button>
          </div>
        </div>

        <div className="phy-units-result" role="status" aria-live="polite">
          {conversion.ok ? (
            <>
              <div className="small mut">{s.resultLabel}</div>
              <div className="mono" style={{ fontSize: "1.35rem", fontWeight: 700 }}>
                {formatNumber(conversion.value)} {toUnit}
              </div>
              <div className="small mut">
                {formatNumber(parsed.ok ? parsed.value : 0)} {fromUnit} = {formatNumber(conversion.value)} {toUnit}
              </div>
            </>
          ) : (
            <div className="small mut">{conversion.reason}</div>
          )}
        </div>

        {!compatible && <Notice kind="warn">{s.incompatible}</Notice>}

        <div className="phy-units-notes small mut">
          <strong>{s.notesTitle}</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            <li>{s.noteSi}</li>
            <li>{s.noteExact}</li>
            <li>{s.noteTemperature}</li>
          </ul>
        </div>
      </Panel>
    </div>
  );
}
