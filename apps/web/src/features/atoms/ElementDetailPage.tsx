import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, EmptyState, Notice, Panel, Prop, SourceList } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { CATEGORY_CSS, elementRepository } from "@/scientific/elementRepository";
import { electronShells, valenceElectronsApprox } from "@/scientific/electrons";
import { historyStore } from "@/storage/history";
import { AddToProjectButton } from "@/features/projects/AddToProjectButton";
import { AtomAnimationPanel } from "./AtomAnimationPanel";
import { BohrModel } from "./BohrModel";
import { compareStore, useCompareSelection } from "./compareStore";
import "./atoms.css";

const kelvinToCelsius = (k: number) => k - 273.15;

export default function ElementDetailPage() {
  const d = useDict();
  const { z } = useParams();
  const num = Number(z);
  const el = Number.isInteger(num) ? elementRepository.byAtomicNumber(num) : null;
  const compare = useCompareSelection();

  useEffect(() => {
    if (el) void historyStore.record("element", String(el.atomicNumber), `${el.nameFr} (${el.symbol})`);
  }, [el]);

  if (!el) {
    return (
      <div className="page">
        <EmptyState title={d.elements.notFound}>
          <Link to="/elements" className="btn" style={{ marginTop: 10 }}>
            {d.actions.back}
          </Link>
        </EmptyState>
      </div>
    );
  }

  const css = CATEGORY_CSS[el.category ?? ""] ?? "unknown";
  const catLabel = el.category ? d.elements.categoryLabel[el.category] ?? el.category : null;
  const stateLabel = el.standardState ? d.elements.stateLabel[el.standardState] ?? el.standardState : null;
  const shells = el.electronConfiguration ? electronShells(el.electronConfiguration) : null;
  const valence = shells && shells.ok ? valenceElectronsApprox(shells.value.shells, el.block) : null;
  const prev = elementRepository.byAtomicNumber(el.atomicNumber - 1);
  const next = elementRepository.byAtomicNumber(el.atomicNumber + 1);
  const inCompare = compare.includes(el.atomicNumber);
  const src = elementRepository.dataset.source;
  // Ion le plus courant (lecture pédagogique, catégories PubChem en anglais) :
  // alcalins +1, alcalino-terreux +2, halogènes −1, chalcogènes (non-métaux du groupe 16) −2.
  const commonCharge =
    el.category === "Alkali metal"
      ? 1
      : el.category === "Alkaline earth metal"
        ? 2
        : el.category === "Halogen"
          ? -1
          : el.category === "Nonmetal" && el.group === 16
            ? -2
            : 0;
  const totalElectrons = el.atomicNumber;

  return (
    <div className="page">
      <nav className="row between" style={{ marginBottom: 12 }} aria-label={d.elements.neighbors}>
        <Link to="/elements" className="btn btn--ghost btn--sm">
          <Icon name="chevron-left" size={16} /> {d.elements.title}
        </Link>
        <div className="row">
          {prev ? (
            <Link to={`/elements/${prev.atomicNumber}`} className="btn btn--sm" aria-label={`${d.elements.prev} : ${prev.nameFr}`}>
              <Icon name="chevron-left" size={16} /> {prev.symbol}
            </Link>
          ) : null}
          {next ? (
            <Link to={`/elements/${next.atomicNumber}`} className="btn btn--sm" aria-label={`${d.elements.next} : ${next.nameFr}`}>
              {next.symbol} <Icon name="chevron-right" size={16} />
            </Link>
          ) : null}
        </div>
      </nav>

      <Panel notch className="stack">
        <div className="el-hero" style={{ ["--cat" as string]: `var(--cat-${css})` }}>
          <div className="el-hero__sym" aria-hidden="true">
            <span className="el-hero__z">{el.atomicNumber}</span>
            {el.symbol}
            <span className="el-hero__mass">{el.atomicWeightRaw ?? "—"}</span>
          </div>
          <div>
            <div className="kicker">{d.elements.sheet}</div>
            <h1 style={{ textTransform: "none", letterSpacing: "0.04em" }}>{el.nameFr}</h1>
            <p className="mut" style={{ margin: "2px 0 8px" }}>
              {el.name} · {d.elements.atomicNumber} {el.atomicNumber}
            </p>
            <div className="row">
              {catLabel && <Badge tone="cy">{catLabel}</Badge>}
              {stateLabel && <Badge>{stateLabel}</Badge>}
              <Badge>
                {d.elements.period} {el.period}
              </Badge>
              {el.group !== null ? (
                <Badge>
                  {d.elements.group} {el.group}
                </Badge>
              ) : (
                <Badge>{d.elements.block} f</Badge>
              )}
            </div>
          </div>
        </div>
        <div className="row">
          <AddToProjectButton kind="element" refId={String(el.atomicNumber)} label={`${el.nameFr} (${el.symbol})`} />
          <button
            type="button"
            className="btn"
            aria-pressed={inCompare}
            onClick={() => {
              if (!compareStore.toggle(el.atomicNumber)) alert(d.elements.compareHint);
            }}
          >
            <Icon name="compare" size={17} /> {inCompare ? d.elements.removeCompare : d.elements.addCompare}
          </button>
          {compare.length >= 2 && (
            <Link to="/elements/comparer" className="btn btn--primary">
              {d.actions.compare} ({compare.length})
            </Link>
          )}
        </div>
      </Panel>

      <div className="grid-2" style={{ marginTop: 14 }}>
        <Panel title={d.elements.identity}>
          <div className="props">
            <Prop label={d.elements.nameFr} value={el.nameFr} status="database" mono={false} note="Nom français fourni par NEXUS LAB (nomenclature usuelle)." />
            <Prop label={d.elements.nameEn} value={el.name} status="database" mono={false} />
            <Prop label={d.elements.symbol} value={el.symbol} status="database" />
            <Prop label={d.elements.atomicNumber} value={el.atomicNumber} status="database" />
            <Prop label={d.elements.atomicWeight} value={el.atomicWeightRaw} unit="u" status="database" note="Valeur conventionnelle (PubChem/IUPAC). Pour les éléments sans isotope stable : nombre de masse de l'isotope le plus stable." />
            <Prop label={d.elements.category} value={catLabel} status="database" mono={false} />
            <Prop label={d.elements.group} value={el.group} status="computed" note="Groupe, période et bloc déduits du numéro atomique (convention 18 colonnes)." />
            <Prop label={d.elements.period} value={el.period} status="computed" />
            <Prop label={d.elements.block} value={el.block} status="computed" />
          </div>
        </Panel>

        <Panel title={d.elements.physical}>
          <div className="props">
            <Prop label={d.elements.standardState} value={stateLabel} status="database" mono={false} />
            <Prop
              label={d.elements.meltingPoint}
              value={el.meltingPoint_K !== null ? `${fmtNumber(el.meltingPoint_K, 2)} K` : null}
              status="database"
              note={el.meltingPoint_K !== null ? `≈ ${fmtNumber(kelvinToCelsius(el.meltingPoint_K), 2)} °C (conversion NEXUS LAB)` : undefined}
            />
            <Prop
              label={d.elements.boilingPoint}
              value={el.boilingPoint_K !== null ? `${fmtNumber(el.boilingPoint_K, 2)} K` : null}
              status="database"
              note={el.boilingPoint_K !== null ? `≈ ${fmtNumber(kelvinToCelsius(el.boilingPoint_K), 2)} °C (conversion NEXUS LAB)` : undefined}
            />
            <Prop label={d.elements.density} value={el.density_g_cm3 !== null ? fmtNumber(el.density_g_cm3, 6) : null} unit="g/cm³" status="database" note="Conditions selon PubChem (gaz : 0 °C, 1 atm)." />
          </div>
        </Panel>

        <Panel title={d.elements.atomic}>
          <div className="props">
            <Prop label={d.elements.electronegativity} value={el.electronegativity !== null ? fmtNumber(el.electronegativity, 2) : null} status="database" />
            <Prop label={d.elements.atomicRadius} value={el.atomicRadius_pm} unit="pm" status="database" />
            <Prop label={d.elements.ionizationEnergy} value={el.ionizationEnergy_eV !== null ? fmtNumber(el.ionizationEnergy_eV, 3) : null} unit="eV" status="database" />
            <Prop label={d.elements.electronAffinity} value={el.electronAffinity_eV !== null ? fmtNumber(el.electronAffinity_eV, 3) : null} unit="eV" status="database" />
            <Prop label={d.elements.oxidationStates} value={el.oxidationStates} status="database" />
          </div>
        </Panel>

        <Panel title={d.elements.electronic}>
          <div className="props">
            <Prop
              label={d.elements.electronConfiguration}
              value={el.electronConfiguration ? el.electronConfiguration.replace(/\s*\(predicted\)/i, "") : null}
              status="database"
              note={el.electronConfigurationPredicted ? d.elements.electronConfigurationPredicted : undefined}
            />
            <Prop label={d.elements.shells} value={shells && shells.ok ? shells.value.shells.join(" · ") : null} status="computed" />
            <Prop label={d.elements.valence} value={valence} status="computed" note={valence === null ? "Non calculé pour les blocs d et f (définition ambiguë)." : "Électrons de la couche n la plus élevée (blocs s et p)."} />
          </div>
        </Panel>

        <Panel title={d.elements.bohrTitle}>
          <BohrModel el={el} />
        </Panel>

        <AtomAnimationPanel
          symbol={el.symbol}
          nameFr={el.nameFr}
          protons={el.atomicNumber}
          electrons={totalElectrons}
          commonCharge={commonCharge}
        />

        <div className="stack">
          <Panel title={d.elements.history}>
            <div className="props">
              <Prop label={d.elements.yearDiscovered} value={el.yearDiscovered === "Ancient" ? "Antiquité" : el.yearDiscovered} status="database" mono={false} />
            </div>
          </Panel>
          <Panel title={d.elements.isotopes}>
            <Notice kind="info">{d.elements.isotopesUnavailable}</Notice>
          </Panel>
          <Panel title={d.elements.usages}>
            <Notice kind="info">{d.elements.usagesUnavailable}</Notice>
          </Panel>
        </div>
      </div>

      <div style={{ marginTop: 14 }} />
      <Panel title={d.provenance.source} className="stack">
        <SourceList sources={[src]} />
        <Notice kind="info">{d.provenance.externalData} — les champs « Calculé » sont dérivés par NEXUS LAB des données ci-dessus.</Notice>
      </Panel>
    </div>
  );
}
