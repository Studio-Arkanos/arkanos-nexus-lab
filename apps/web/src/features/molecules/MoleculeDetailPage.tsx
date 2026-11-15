import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { RDKIT_ENGINE_ID, type RdkitAnalysisOutput, type RdkitEngineInput, type RdkitStereoAnalysis } from "@nexus-lab/molecular-engine";
import { Icon } from "@/components/Icon";
import { Badge, CopyButton, EmptyState, Formula, Loading, Notice, Panel, Prop, SourceList, StatusBadge } from "@/components/ui";
import { fmtNumber, useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";
import { engineRegistry } from "@/scientific/engines/registry";
import { molarMass } from "@/scientific/mass";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import { bondOrderSummary, parseSdf } from "@/scientific/sdf";
import { bondLengths } from "@/scientific/geometry3d";
import type { MoleculeRecord, Structure3dOrigin } from "@nexus-lab/domain";
import { usePreferences } from "@/app/PreferencesContext";
import { PROFILE_EFFECTS } from "@/services/capabilities";
import { historyStore } from "@/storage/history";
import { AddToProjectButton } from "@/features/projects/AddToProjectButton";
import { Viewer2D } from "./Viewer2D";
import { Viewer3D } from "./Viewer3D";
import "./molecules.css";

type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; rec: MoleculeRecord };

export default function MoleculeDetailPage() {
  const d = useDict();
  const { id = "" } = useParams();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [view, setView] = useState<"2d" | "3d">("2d");
  const { profile } = usePreferences();
  const auto3d = PROFILE_EFFECTS[profile].auto3d;

  useEffect(() => {
    let cancelled = false;
    setState({ kind: "loading" });
    moleculeRepository.record(id).then((r) => {
      if (cancelled) return;
      if (r.ok) {
        setState({ kind: "ready", rec: r.value });
        // Profil Essentiel : la fiche s'ouvre en 2D, la 3D reste disponible à la demande (§12.2).
        setView(r.value.structures.sdf3d && auto3d ? "3d" : "2d");
        void historyStore.record("molecule", r.value.id, r.value.nameFr);
      } else setState({ kind: "error", message: r.error });
    });
    return () => {
      cancelled = true;
    };
    // `auto3d` ne doit pas rouvrir la 3D à chaque changement de profil : lu au chargement de la fiche.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const rec = state.kind === "ready" ? state.rec : null;
  const [stereoAnalysis, setStereoAnalysis] = useState<{ status: "loading" | "ready" | "unavailable"; stereo: RdkitStereoAnalysis | null }>({
    status: "loading",
    stereo: null,
  });

  useEffect(() => {
    if (!rec) return;
    const input = rec.smiles ? { text: rec.smiles, format: "smiles" as const } : rec.structures.sdf2d ? { text: rec.structures.sdf2d, format: "sdf" as const } : null;
    if (!input) {
      setStereoAnalysis({ status: "unavailable", stereo: null });
      return;
    }
    const engine = engineRegistry.get<RdkitEngineInput, RdkitAnalysisOutput>(RDKIT_ENGINE_ID);
    if (!engine) {
      setStereoAnalysis({ status: "unavailable", stereo: null });
      return;
    }
    const ctrl = new AbortController();
    setStereoAnalysis({ status: "loading", stereo: null });
    void engine.run(input, { signal: ctrl.signal }).then((res) => {
      if (ctrl.signal.aborted) return;
      if (res.ok && res.value.stereo) {
        setStereoAnalysis({ status: "ready", stereo: res.value.stereo });
      } else {
        setStereoAnalysis({ status: "unavailable", stereo: null });
      }
    });
    return () => ctrl.abort();
  }, [rec]);

  const parsed2d = useMemo(() => (rec?.structures.sdf2d ? parseSdf(rec.structures.sdf2d) : null), [rec]);
  const parsed3d = useMemo(() => (rec?.structures.sdf3d ? parseSdf(rec.structures.sdf3d) : null), [rec]);
  const localMass = useMemo(() => (rec?.formula ? molarMass(rec.formula, elementRepository.symbolMap()) : null), [rec]);
  const fixedRadii = useMemo(() => rec?.geometry?.ionicRadii_A, [rec]);

  if (state.kind === "loading") {
    return (
      <div className="page">
        <Loading />
      </div>
    );
  }
  if (state.kind === "error" || !rec) {
    return (
      <div className="page">
        <EmptyState title={d.molecules.notFound}>
          <p className="small mut">{state.kind === "error" ? state.message : ""}</p>
          <Link to="/molecules" className="btn" style={{ marginTop: 10 }}>
            {d.actions.back}
          </Link>
        </EmptyState>
      </div>
    );
  }

  const has3d = Boolean(rec.structures.sdf3d);
  const origin3d: Structure3dOrigin = rec.structures.sdf3dOrigin ?? "pubchem-conformer";
  const bondSummary = parsed2d && parsed2d.ok ? bondOrderSummary(parsed2d.value) : null;
  const show3d = view === "3d" && has3d;
  const geometry = rec.geometry ?? null;
  const shownBond = geometry?.kind === "diatomic" && origin3d === "pubchem-conformer" && parsed3d && parsed3d.ok ? bondLengths(parsed3d.value)[0] ?? null : null;
  const view2d = rec.structures.sdf2d ? (
    <>
      <Viewer2D sdf={rec.structures.sdf2d} />
      <p className="mut small" style={{ margin: 0 }}>
        <StatusBadge status="database" /> {d.molecules.view2dNote}
      </p>
    </>
  ) : (
    <Notice kind="warn">{d.status.noData}</Notice>
  );

  return (
    <div className="page">
      <nav style={{ marginBottom: 12 }}>
        <Link to="/molecules" className="btn btn--ghost btn--sm">
          <Icon name="chevron-left" size={16} /> {d.molecules.title}
        </Link>
      </nav>

      <Panel notch className="stack">
        <div className="mol-hero">
          <div>
            <div className="kicker">{d.molecules.sheet}</div>
            <h1 style={{ textTransform: "none", letterSpacing: "0.04em" }}>{rec.nameFr}</h1>
            <p className="mut" style={{ margin: "2px 0 8px" }}>
              {rec.title}
              {rec.iupacName ? <> · {rec.iupacName}</> : null}
            </p>
            <div className="row">
              <span className="mol-card__formula" style={{ fontSize: 22 }}>
                <Formula value={rec.formula} />
              </span>
              <Badge>{d.molecules.categoryLabel[rec.category] ?? rec.category}</Badge>
              <Badge tone="cy">CID {rec.cid}</Badge>
            </div>
          </div>
          <div className="row">
            <Link to={`/molecules/atelier?molecule=${rec.id}`} className="btn">
              <Icon name="molecule" size={17} /> {d.molecules.openInStudio}
            </Link>
            <AddToProjectButton kind="molecule" refId={rec.id} label={rec.nameFr} />
            <a className="btn" href={`https://pubchem.ncbi.nlm.nih.gov/compound/${rec.cid}`} target="_blank" rel="noopener noreferrer">
              {d.molecules.pubchemLink} <Icon name="external" size={15} />
            </a>
          </div>
        </div>
      </Panel>

      <div className="grid-2" style={{ marginTop: 14, alignItems: "start" }}>
        <Panel
          title={d.molecules.structure}
          action={
            <div className="seg" role="group" aria-label={d.molecules.structure}>
              <button type="button" className={`seg__btn ${!show3d ? "seg__btn--on" : ""}`} aria-pressed={!show3d} onClick={() => setView("2d")}>
                {d.actions.view2d}
              </button>
              <button type="button" className={`seg__btn ${show3d ? "seg__btn--on" : ""}`} aria-pressed={show3d} onClick={() => setView("3d")} disabled={!has3d} title={!has3d ? d.molecules.no3d : undefined}>
                {d.actions.view3d}
              </button>
            </div>
          }
        >
          <div className="stack">
            {show3d && rec.structures.sdf3d ? (
              <>
                <Viewer3D sdf={rec.structures.sdf3d} moleculeId={rec.id} moleculeName={rec.nameFr} origin={origin3d} fixedRadii={fixedRadii} fallback={view2d} />
                <p className="mut small" style={{ margin: 0 }}>
                  {origin3d === "pubchem-conformer" ? (
                    <>
                      <StatusBadge status="computed" /> {d.molecules.view3dNote}
                    </>
                  ) : (
                    <>
                      <StatusBadge status="measured" /> <StatusBadge status="computed" />{" "}
                      {origin3d === "nexus-diatomic-from-measured-re" ? d.molecules.view3dNoteDiatomic : d.molecules.view3dNoteLattice}
                    </>
                  )}
                </p>
              </>
            ) : (
              <>
                {view2d}
                {!has3d && <Notice kind="info">{d.molecules.no3d}</Notice>}
              </>
            )}
          </div>
        </Panel>

        <div className="stack">
          <Panel title={d.molecules.identity}>
            <div className="props">
              <Prop label={d.molecules.nameFr} value={rec.nameFr} status="database" mono={false} note="Nom français fourni par NEXUS LAB." />
              <Prop label={d.molecules.title_} value={rec.title} status="database" mono={false} />
              <Prop label={d.molecules.iupac} value={rec.iupacName} status="database" mono={false} />
              <Prop label={d.molecules.formula} value={<Formula value={rec.formula} />} status="database" />
              <Prop label={d.molecules.molecularWeight} value={rec.molecularWeight !== null ? fmtNumber(rec.molecularWeight, 3) : null} unit="g/mol" status="database" />
              <Prop
                label={d.molecules.molarMassLocal}
                value={localMass && localMass.ok ? fmtNumber(localMass.value.value, 3) : null}
                unit="g/mol"
                status="computed"
                note={localMass && !localMass.ok ? localMass.error : d.molecules.molarMassLocalNote}
              />
              <Prop
                label={d.molecules.massComposition}
                value={
                  localMass && localMass.ok
                    ? localMass.value.contributions
                        .map((c) => `${c.symbol} ${fmtNumber(c.massPercent, 2)} %`)
                        .join(" · ")
                    : null
                }
                status="computed"
                mono={false}
                note={d.molecules.massCompositionNote}
              />
              <Prop label={d.molecules.exactMass} value={rec.exactMass !== null ? fmtNumber(rec.exactMass, 5) : null} unit="u" status="database" />
              <Prop label={d.molecules.monoisotopicMass} value={rec.monoisotopicMass !== null ? fmtNumber(rec.monoisotopicMass, 5) : null} unit="u" status="database" />
              <Prop label={d.molecules.charge} value={rec.charge} status="database" />
              <Prop label={d.molecules.atomCount} value={parsed2d && parsed2d.ok ? parsed2d.value.atoms.length : null} status="computed" note="Comptage NEXUS LAB sur la structure 2D PubChem (hydrogènes explicites inclus)." />
              <Prop label={d.molecules.heavyAtomCount} value={rec.heavyAtomCount} status="database" />
              <Prop label={d.molecules.bondCount} value={parsed2d && parsed2d.ok ? parsed2d.value.bonds.length : null} status="computed" />
              <Prop
                label={d.molecules.bondTypes}
                value={
                  bondSummary
                    ? Object.entries(bondSummary)
                        .map(([o, n]) => `${n} ${d.molecules.bondLabel[Number(o)] ?? `ordre ${o}`}${n > 1 ? "s" : ""}`)
                        .join(", ")
                    : null
                }
                status="computed"
                mono={false}
                note="Ordres de liaison tels qu'écrits dans le SDF PubChem (forme de Kekulé)."
              />
              <Prop
                label={d.molecules.stereo}
                value={
                  stereoAnalysis.status === "ready" && stereoAnalysis.stereo
                    ? stereoAnalysis.stereo.chiralCenters.length === 0 && stereoAnalysis.stereo.bondStereo.length === 0
                      ? d.molecules.stereoNone
                      : [
                          ...stereoAnalysis.stereo.chiralCenters.map((c) => `Atome #${c.atomIndex + 1} ${c.configuration}`),
                          ...stereoAnalysis.stereo.bondStereo.map((b) => `Liaison ${b.atomA + 1}-${b.atomB + 1} ${b.configuration}`),
                        ].join(" · ")
                    : null
                }
                status={stereoAnalysis.status === "ready" ? "computed" : "unknown"}
                mono={false}
                note={stereoAnalysis.status === "ready" ? d.molecules.stereoNote : d.molecules.stereoUnavailable}
              />
            </div>
          </Panel>

          {geometry && (
            <Panel title={d.molecules.geometry}>
              <div className="props">
                {geometry.kind === "diatomic" && (
                  <>
                    <Prop label={d.molecules.geometryRe} value={geometry.internuclearDistance_A !== undefined ? fmtNumber(geometry.internuclearDistance_A, 6) : null} unit="Å" status={geometry.status} note={d.molecules.geometryReNote} />
                    <Prop label={d.molecules.geometryState} value={geometry.electronicState ?? null} status={geometry.status} mono={false} />
                    {shownBond && (
                      <Prop
                        label={d.molecules.bondInShown}
                        value={fmtNumber(shownBond.length, 3)}
                        unit="Å"
                        status="computed"
                        note={d.molecules.bondInShownNote}
                      />
                    )}
                  </>
                )}
                {geometry.kind === "crystal-unit-cell" && (
                  <>
                    <Prop label={d.molecules.geometryLattice} value={geometry.latticeParameter_A !== undefined ? fmtNumber(geometry.latticeParameter_A, 4) : null} unit="Å" status={geometry.status} note={d.molecules.geometryLatticeNote} />
                    <Prop label={d.molecules.geometryNeighbour} value={geometry.nearestNeighbourDistance_A !== undefined ? fmtNumber(geometry.nearestNeighbourDistance_A, 5) : null} unit="Å" status="computed" note={d.molecules.geometryNeighbourNote} />
                    <Prop label={d.molecules.geometrySpaceGroup} value={geometry.spaceGroup ?? null} status={geometry.status} mono={false} />
                    <Prop label={d.molecules.geometryTemperature} value={geometry.temperature_K !== undefined ? fmtNumber(geometry.temperature_K, 2) : null} unit="K" status={geometry.status} />
                    <Prop
                      label={d.molecules.geometryIonicRadii}
                      value={geometry.ionicRadii_A ? Object.entries(geometry.ionicRadii_A).map(([s, r]) => `${s} ${fmtNumber(r, 2)} Å`).join(" · ") : null}
                      status="database"
                      mono={false}
                      note={d.molecules.geometryIonicRadiiNote}
                    />
                  </>
                )}
              </div>
              {geometry.note ? (
                <p className="mut small" style={{ marginTop: 8 }}>
                  {geometry.note}
                </p>
              ) : null}
            </Panel>
          )}

          <Panel title={d.molecules.identifiers}>
            {(
              [
                ["smiles", rec.smiles],
                ["inchi", rec.inchi],
                ["inchikey", rec.inchikey],
              ] as const
            ).map(([k, v]) => (
              <div className="ident" key={k}>
                <span className="ident__label">{d.molecules[k]}</span>
                <span className={`ident__value ${v ? "" : "prop__value--na"}`}>{v ?? d.status.noData}</span>
                {v ? <CopyButton text={v} label={d.molecules[k]} /> : <span />}
              </div>
            ))}
            <div className="ident">
              <span className="ident__label">{d.molecules.cid}</span>
              <span className="ident__value">{rec.cid}</span>
              <CopyButton text={String(rec.cid)} label="CID" />
            </div>
          </Panel>

          <Panel title={d.molecules.computedProps}>
            <div className="props">
              <Prop label={d.molecules.xlogp} value={rec.xlogp} status="database" />
              <Prop label={d.molecules.tpsa} value={rec.tpsa} unit="Å²" status="database" />
              <Prop label={d.molecules.hbd} value={rec.hBondDonorCount} status="database" />
              <Prop label={d.molecules.hba} value={rec.hBondAcceptorCount} status="database" />
              <Prop label={d.molecules.rotatable} value={rec.rotatableBondCount} status="database" />
            </div>
            <p className="mut small" style={{ marginTop: 8 }}>
              Valeurs calculées par PubChem (statut « base de données » : non mesurées, non recalculées par NEXUS LAB).
            </p>
          </Panel>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <Panel title={d.provenance.source} className="stack">
          <SourceList sources={rec.provenance} />
          <Notice kind="info">{d.provenance.notValidation}</Notice>
        </Panel>
      </div>
    </div>
  );
}
