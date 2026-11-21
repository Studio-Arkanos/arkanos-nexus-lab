import { useEffect, useMemo, useState } from "react";
import {
  CURATED_MATERIALS,
  type CrystalLatticeInput,
  type CrystalLatticeResult,
  type CrystalSystemKey,
} from "@nexus-lab/materials-engine";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, downloadText, useToast } from "@/components/ui";
import { CrystalAnimationPanel } from "./CrystalAnimationPanel";
import { usePreferences } from "@/app/PreferencesContext";
import { Viewer2D } from "@/features/molecules/Viewer2D";
import { Viewer3D } from "@/features/molecules/Viewer3D";
import { PROFILE_EFFECTS } from "@/services/capabilities";
import { fmtNumber, useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";
import { CRYSTAL_LATTICE_SOLVER_ID, engineRegistry } from "@/scientific/engines/registry";
import { labReportsStore } from "@/storage/labReports";

const CRYSTALLINE_PRESETS = CURATED_MATERIALS.filter((m) => m.crystalLattice !== null);

const SYSTEM_OPTIONS: Array<{ key: CrystalSystemKey; label: string }> = [
  { key: "sc", label: "Cubique simple (CS)" },
  { key: "bcc", label: "Cubique centré (CC)" },
  { key: "fcc", label: "Cubique à faces centrées (CFC)" },
  { key: "diamond", label: "Cubique diamant" },
  { key: "hcp", label: "Hexagonal compact (HC)" },
  { key: "rocksalt", label: "Halite / NaCl (CFC ionique)" },
];

export function CrystalLatticeTab({ presetMaterialId }: { presetMaterialId: string | null }) {
  const d = useDict();
  const m = d.materials.lattice;
  const toast = useToast();
  const { profile } = usePreferences();

  const [selectedPresetId, setSelectedPresetId] = useState<string>(presetMaterialId ?? "cuivre");
  const [system, setSystem] = useState<CrystalSystemKey>("fcc");
  const [aA, setAA] = useState("3.6149");
  const [cA, setCA] = useState("4.6855");
  const [primarySymbol, setPrimarySymbol] = useState("Cu");
  const [secondarySymbol, setSecondarySymbol] = useState("Cl");
  const [primaryMass, setPrimaryMass] = useState("63.546");
  const [secondaryMass, setSecondaryMass] = useState("35.45");
  const [fixedRadii, setFixedRadii] = useState<Record<string, number> | undefined>(undefined);
  // Pas de 3D d'office sur un appareil classé « essentiel » (contexte WebGL coûteux, risque de gel
  // du fil principal sur matériel modeste). Lu au montage : l'utilisateur peut toujours basculer.
  const [viewMode, setViewMode] = useState<"3d" | "2d">(() => (PROFILE_EFFECTS[profile].auto3d ? "3d" : "2d"));

  const [result, setResult] = useState<CrystalLatticeResult | null>(null);
  const [meta, setMeta] = useState<CalculationMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (matId: string) => {
    const mat = CRYSTALLINE_PRESETS.find((x) => x.id === matId);
    if (!mat || !mat.crystalLattice) return;
    setSelectedPresetId(mat.id);
    const l = mat.crystalLattice;
    setSystem(l.system);
    setAA(String(l.a_A));
    if (l.c_A) setCA(String(l.c_A));

    const sp1 = l.species[0];
    const sp2 = l.species[1];
    if (sp1) {
      setPrimarySymbol(sp1.symbol);
      setPrimaryMass(String(sp1.molarMass_g_mol));
    }
    if (sp2) {
      setSecondarySymbol(sp2.symbol);
      setSecondaryMass(String(sp2.molarMass_g_mol));
    }
    const radii: Record<string, number> = {};
    for (const sp of l.species) {
      if (sp.displayRadius_A) radii[sp.symbol] = sp.displayRadius_A;
    }
    setFixedRadii(Object.keys(radii).length > 0 ? radii : undefined);
  };

  useEffect(() => {
    if (presetMaterialId) {
      applyPreset(presetMaterialId);
    }
  }, [presetMaterialId]);

  const activePreset = useMemo(
    () => CRYSTALLINE_PRESETS.find((x) => x.id === selectedPresetId) ?? null,
    [selectedPresetId],
  );

  useEffect(() => {
    const engine = engineRegistry.get<CrystalLatticeInput, CrystalLatticeResult>(CRYSTAL_LATTICE_SOLVER_ID);
    if (!engine) return;
    const ctrl = new AbortController();
    const aNum = Number.parseFloat(aA);
    const cNum = Number.parseFloat(cA);
    const m1 = Number.parseFloat(primaryMass);
    const m2 = Number.parseFloat(secondaryMass);

    const input: CrystalLatticeInput = {
      system,
      a_A: aNum,
      ...(system === "hcp" ? { c_A: cNum } : {}),
      primarySymbol: primarySymbol.trim() || "X",
      molarMassPrimary_g_mol: m1,
      ...(system === "rocksalt"
        ? {
            secondarySymbol: secondarySymbol.trim() || "Y",
            molarMassSecondary_g_mol: m2,
          }
        : {}),
      ...(fixedRadii ? { ionicRadii_A: fixedRadii } : {}),
    };

    const timer = window.setTimeout(() => {
      void engine.run(input, { signal: ctrl.signal }).then((res) => {
        if (ctrl.signal.aborted) return;
        setMeta(res.metadata);
        if (res.ok) {
          setResult(res.value);
          setError(null);
        } else {
          setResult(null);
          setError(res.error);
        }
      });
    }, 80);

    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [system, aA, cA, primarySymbol, secondarySymbol, primaryMass, secondaryMass, fixedRadii]);

  const handleElementLookup = (sym: string, target: "primary" | "secondary") => {
    const clean = sym.trim();
    const el = elementRepository.bySymbol(clean);
    if (target === "primary") {
      setPrimarySymbol(sym);
      if (el?.atomicWeight) setPrimaryMass(String(el.atomicWeight));
    } else {
      setSecondarySymbol(sym);
      if (el?.atomicWeight) setSecondaryMass(String(el.atomicWeight));
    }
  };

  const handleSaveReport = async () => {
    if (!result) return;
    const saved = await labReportsStore.save({
      kind: "materials",
      title: `Maille ${result.systemLabel} (${primarySymbol}${system === "rocksalt" ? secondarySymbol : ""})`,
      summary: `a = ${result.a_A} Å · Z = ${result.formulaUnitsZ} · APF = ${result.atomicPackingFactor} · ρ_crist = ${result.theoreticalDensity_g_cm3} g/cm³`,
      observations: `Modèle géométrique de maille parfaite (${result.spaceGroup}).`,
      engineId: CRYSTAL_LATTICE_SOLVER_ID,
      engineVersion: meta?.engineVersion ?? "1.0.0",
    });
    if (saved) toast.push(m.savedReport, "ok");
  };

  const presetDensity = activePreset?.properties.density_g_cm3;

  return (
    <div className="stack">
      <Notice kind="warn">{m.nonExtrapolationNotice}</Notice>

      <Panel title={m.presetsTitle} className="stack">
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {CRYSTALLINE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`btn btn--sm ${selectedPresetId === preset.id ? "btn--primary" : ""}`}
              onClick={() => applyPreset(preset.id)}
            >
              {preset.nameFr}
            </button>
          ))}
        </div>

        <div className="mat-lattice-form">
          <div className="field">
            <label htmlFor="lat-sys">{m.systemLabel}</label>
            <select
              id="lat-sys"
              className="select"
              value={system}
              onChange={(e) => {
                setSelectedPresetId("");
                setFixedRadii(undefined);
                setSystem(e.target.value as CrystalSystemKey);
              }}
            >
              {SYSTEM_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="lat-a">Paramètre a (Å)</label>
            <input
              id="lat-a"
              type="number"
              step="0.01"
              min="1.5"
              max="20"
              className="input"
              value={aA}
              onChange={(e) => {
                setSelectedPresetId("");
                setAA(e.target.value);
              }}
            />
          </div>

          {system === "hcp" && (
            <div className="field">
              <label htmlFor="lat-c">Paramètre c (Å)</label>
              <input
                id="lat-c"
                type="number"
                step="0.01"
                min="1.5"
                max="30"
                className="input"
                value={cA}
                onChange={(e) => {
                  setSelectedPresetId("");
                  setCA(e.target.value);
                }}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="lat-el1">{m.primaryAtomLabel}</label>
            <input
              id="lat-el1"
              className="input"
              value={primarySymbol}
              maxLength={3}
              onChange={(e) => {
                setSelectedPresetId("");
                setFixedRadii(undefined);
                handleElementLookup(e.target.value, "primary");
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="lat-m1">{m.primaryMassLabel}</label>
            <input
              id="lat-m1"
              type="number"
              step="0.001"
              min="1"
              max="350"
              className="input"
              value={primaryMass}
              onChange={(e) => setPrimaryMass(e.target.value)}
            />
          </div>

          {system === "rocksalt" && (
            <>
              <div className="field">
                <label htmlFor="lat-el2">{m.secondaryAtomLabel}</label>
                <input
                  id="lat-el2"
                  className="input"
                  value={secondarySymbol}
                  maxLength={3}
                  onChange={(e) => {
                    setSelectedPresetId("");
                    setFixedRadii(undefined);
                    handleElementLookup(e.target.value, "secondary");
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="lat-m2">{m.secondaryMassLabel}</label>
                <input
                  id="lat-m2"
                  type="number"
                  step="0.001"
                  min="1"
                  max="350"
                  className="input"
                  value={secondaryMass}
                  onChange={(e) => setSecondaryMass(e.target.value)}
                />
              </div>
            </>
          )}
        </div>
      </Panel>

      {error && <Notice kind="error">{error}</Notice>}

      <CrystalAnimationPanel result={result} system={system} symbol={primarySymbol.trim() || "X"} />

      {result && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <Panel
            title={`${result.systemLabel} (${result.spaceGroup})`}
            action={
              <div className="row" style={{ gap: 6 }}>
                <div className="seg" role="group" aria-label={d.molecules.structure}>
                  <button
                    type="button"
                    className={`seg__btn ${viewMode === "3d" ? "seg__btn--on" : ""}`}
                    onClick={() => setViewMode("3d")}
                  >
                    {d.actions.view3d}
                  </button>
                  <button
                    type="button"
                    className={`seg__btn ${viewMode === "2d" ? "seg__btn--on" : ""}`}
                    onClick={() => setViewMode("2d")}
                  >
                    {d.actions.view2d}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => downloadText(`nexus-lab-maille-${system}-${primarySymbol}.mol`, result.sdf3d, "chemical/x-mdl-molfile")}
                >
                  <Icon name="download" size={14} /> MOL
                </button>
                <button type="button" className="btn btn--sm" onClick={() => void handleSaveReport()}>
                  <Icon name="check" size={14} /> {m.saveReportAction}
                </button>
              </div>
            }
            className="stack"
          >
            {viewMode === "3d" ? (
              <Viewer3D
                sdf={result.sdf3d}
                moleculeId={`lattice-${system}-${primarySymbol}`}
                moleculeName={`${result.systemLabel} ${primarySymbol}`}
                origin="nexus-unit-cell-from-measured-lattice"
                fixedRadii={fixedRadii}
                originBadgeText={activePreset ? "Maille · réf. mesurée" : "Maille · calculée"}
                originTitleText="Maille cristalline générée par crystal-lattice-solver (niveau L2) ; les segments illustrent les premiers voisins."
                fallback={<Viewer2D sdf={result.sdf3d} controls />}
              />
            ) : (
              <Viewer2D sdf={result.sdf3d} controls />
            )}
            <p className="mut small" style={{ margin: 0 }}>
              {m.viewerNote}
            </p>
          </Panel>

          <Panel title={m.metricsTitle} className="stack">
            <div className="row" style={{ gap: 8 }}>
              <Badge tone="cy">{result.spaceGroup}</Badge>
              <Badge tone="ok">{result.atoms.length} nœuds affichés</Badge>
              <Badge>{result.bonds.length} liaisons premiers voisins</Badge>
            </div>

            <div className="mat-lattice-metrics">
              <div className="mat-metric-box">
                <div className="mut small">Volume de maille V</div>
                <div className="mono">{fmtNumber(result.cellVolume_A3, 2)} Å³</div>
              </div>
              <div className="mat-metric-box">
                <div className="mut small">Motifs / maille (Z)</div>
                <div className="mono">{result.formulaUnitsZ}</div>
              </div>
              <div className="mat-metric-box">
                <div className="mut small">Coordinence</div>
                <div className="mono">{result.coordinationNumber}</div>
              </div>
              <div className="mat-metric-box">
                <div className="mut small">Distance 1er voisin d_min</div>
                <div className="mono">{fmtNumber(result.nearestNeighbor_A, 3)} Å</div>
              </div>
              <div className="mat-metric-box">
                <div className="mut small">Rayon sphère dure</div>
                <div className="mono">{fmtNumber(result.hardSphereRadius_A, 3)} Å</div>
              </div>
              <div className="mat-metric-box">
                <div className="mut small">Compacité (APF)</div>
                <div className="mono">{fmtNumber(result.atomicPackingFactor, 4)}</div>
              </div>
              <div className="mat-metric-box">
                <div className="mut small">Masse volumique crist. (ρ_th)</div>
                <div className="mono">{fmtNumber(result.theoreticalDensity_g_cm3, 3)} g/cm³</div>
              </div>
              {presetDensity && presetDensity.value !== null && (
                <div className="mat-metric-box">
                  <div className="mut small">Masse volumique mesurée (réf.)</div>
                  <div className="mono">{fmtNumber(presetDensity.value, 3)} g/cm³</div>
                </div>
              )}
            </div>

            {presetDensity && presetDensity.value !== null && (
              <Notice kind="info">
                Comparaison : la masse volumique cristallographique idéale ({fmtNumber(result.theoreticalDensity_g_cm3, 3)} g/cm³)
                suppose un monocristal sans lacunes ni joints de grains ; la valeur mesurée ({fmtNumber(presetDensity.value, 3)} g/cm³)
                reflète les conditions réelles ({presetDensity.conditions ?? "référence"}).
              </Notice>
            )}

            {meta && <CalculationMeta meta={meta} />}
          </Panel>
        </div>
      )}
    </div>
  );
}
