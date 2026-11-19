import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, SourceList, useToast } from "@/components/ui";
import { fmtDate, useDict } from "@/i18n";
import { elementRepository } from "@/scientific/elementRepository";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import type { HistoryEntry } from "@/storage/db";
import { historyStore } from "@/storage/history";
import { CATEGORY_ORDER } from "@/scientific/elementRepository";

/** Bibliothèque : jeux de données embarqués (provenance), références, projets, historique. */
export default function LibraryPage() {
  const d = useDict();
  const toast = useToast();
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const refresh = () => historyStore.recent(undefined, 30).then(setHistory);
  useEffect(() => {
    void refresh();
  }, []);

  const elementsDs = elementRepository.dataset;
  const molIndex = moleculeRepository.index;

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">Module 08 — Research Database</div>
          <h1>{d.library.title}</h1>
          <p>{d.library.subtitle}</p>
        </div>
        <Link to="/projets" className="btn btn--primary">
          <Icon name="folder" size={16} /> {d.library.openProjects}
        </Link>
      </header>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Panel title={d.library.datasets} className="stack">
          <div>
            <div className="row between">
              <strong>Tableau périodique — 118 éléments</strong>
              <Badge tone="cy">{d.provenance.database}</Badge>
            </div>
            <p className="mut small" style={{ margin: "4px 0 6px" }}>
              Identifiant : <code>{elementsDs.datasetId}</code> · schéma v{elementsDs.schemaVersion} · {d.provenance.retrievedAt} {fmtDate(elementsDs.retrievedAt)}
            </p>
            <SourceList sources={[elementsDs.source]} />
            <p className="mut small">
              Familles couvertes : {CATEGORY_ORDER.map((c) => d.elements.categoryLabel[c] ?? c).join(", ")}.
            </p>
          </div>
          <div>
            <div className="row between">
              <strong>Bibliothèque moléculaire initiale — {molIndex.count} molécules</strong>
              <Badge tone="cy">{d.provenance.database}</Badge>
            </div>
            <p className="mut small" style={{ margin: "4px 0 6px" }}>
              Identifiant : <code>{molIndex.datasetId}</code> · générée le {fmtDate(molIndex.generatedAt)} · {molIndex.molecules.filter((m) => m.has3d).length} conformères 3D disponibles.
            </p>
            <p className="small">
              {molIndex.source.provider} ·{" "}
              <a href={molIndex.source.documentationUrl} target="_blank" rel="noopener noreferrer">
                PUG REST <Icon name="external" size={11} />
              </a>{" "}
              · {d.provenance.license} : {molIndex.source.license}
            </p>
            <p className="mut small">{molIndex.source.notes}</p>
          </div>
          <div>
            <div className="row between">
              <strong>Référentiel Matériaux — 12 matériaux sourcés</strong>
              <Badge tone="cy">{d.provenance.database}</Badge>
            </div>
            <p className="mut small" style={{ margin: "4px 0 6px" }}>
              Métaux (Cu, Fe-α, Al, Ti-α), semi-conducteurs (Si), céramiques (Diamant, Halite COD 9003308, MgO, silice vitreuse), polymères (PEHD, PTFE) et composite (CFRP). Chaque propriété affiche unité, condition et source.
            </p>
          </div>
          <div>
            <div className="row between">
              <strong>BioLab — Modèles éducatifs abstraits (L0/L3)</strong>
              <Badge tone="vio">{d.provenance.pedagogicalModel}</Badge>
            </div>
            <p className="mut small" style={{ margin: "4px 0 6px" }}>
              3 archétypes cellulaires schématiques, modèle B-ADN canonique (10 pb), code génétique standard (NCBI <code>transl_table=1</code>), cinétique de Michaelis-Menten et loi de van 't Hoff.
            </p>
          </div>
          <div>
            <div className="row between">
              <strong>NEXUS AI — Base pédagogique & glossaire (0.8.0)</strong>
              <Badge tone="ok">{d.provenance.pedagogicalModel}</Badge>
            </div>
            <p className="mut small" style={{ margin: "4px 0 6px" }}>
              Moteur déterministe <code>nexus-assistant 1.0.0</code> adossé aux jeux embarqués (118 éléments, 30 molécules, 12 matériaux, 14 réactions, BioLab), glossaire multi-niveaux et banque d'entraînement hors ligne.
            </p>
          </div>
          <Notice kind="info">
            Aucune base massive n'est téléchargée : seules ces données vérifiées sont embarquées et disponibles hors ligne. La recherche distante PubChem optionnelle (avec cache local daté dans IndexedDB) est disponible à la demande dans l'atelier moléculaire.
          </Notice>
        </Panel>

        <div className="stack">
          <Panel title={d.library.references}>
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                PubChem — Kim S. et al., <em>Nucleic Acids Research</em>, mises à jour annuelles ·{" "}
                <a href="https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines" target="_blank" rel="noopener noreferrer">
                  consignes de citation <Icon name="external" size={11} />
                </a>
              </li>
              <li>
                IUPAC — Commission on Isotopic Abundances and Atomic Weights (valeurs conventionnelles des masses atomiques) ·{" "}
                <a href="https://www.ciaaw.org/" target="_blank" rel="noopener noreferrer">
                  ciaaw.org <Icon name="external" size={11} />
                </a>
              </li>
              <li>
                3Dmol.js — Rego N., Koes D., <em>Bioinformatics</em> 31(8), 2015 · licence BSD-3-Clause ·{" "}
                <a href="https://3dmol.org/doc/" target="_blank" rel="noopener noreferrer">
                  documentation <Icon name="external" size={11} />
                </a>
              </li>
              <li>
                RDKit MinimalLib (<code>@rdkit/rdkit</code> 2026.9.2) — Landrum G. et al. · licence BSD-3-Clause ·{" "}
                <a href="https://www.rdkit.org/" target="_blank" rel="noopener noreferrer">
                  rdkit.org <Icon name="external" size={11} />
                </a>
              </li>
            </ul>
          </Panel>

          <Panel
            title={d.library.history}
            action={
              history.length > 0 ? (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() =>
                    void historyStore.clear().then(() => {
                      toast.push(d.library.clearHistory, "ok");
                      void refresh();
                    })
                  }
                >
                  <Icon name="trash" size={14} /> {d.library.clearHistory}
                </button>
              ) : undefined
            }
          >
            {history.length === 0 ? (
              <p className="mut small" style={{ margin: 0 }}>{d.home.noHistory}</p>
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {history.map((h) => (
                  <li key={h.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px solid var(--line2)" }}>
                    <span className="row">
                      <Badge tone={h.kind === "element" ? "cy" : "vio"}>{h.kind === "element" ? d.projects.kindElement : d.projects.kindMolecule}</Badge>
                      <Link to={h.kind === "element" ? `/elements/${h.ref}` : `/molecules/${h.ref}`}>{h.label}</Link>
                    </span>
                    <span className="mono mut small">{fmtDate(h.viewedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
