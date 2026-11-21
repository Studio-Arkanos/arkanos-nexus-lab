/**
 * Atlas du laboratoire : familles de molécules avec schémas animés, verrerie et instruments.
 * Contenu pédagogique : groupes fonctionnels, membres du laboratoire, usage de chaque instrument.
 */
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel } from "@/components/ui";
import { useDict } from "@/i18n";
import {
  LAB_TOOLS,
  MOLECULE_FAMILIES,
  SPECIES,
  VESSELS,
  moleculeSchematic,
  type MoleculeFamilySpec,
} from "@nexus-lab/wetlab-engine";
import { AtomChip } from "./LabBench";
import { MoleculeSchematic } from "./MoleculeSchematic";

/** Composition type d'une famille, utilisée pour le schéma animé (motif pédagogique). */
const FAMILY_DEMO_ATOMS: Record<string, Record<string, number>> = {
  "acides-carboxyliques": { C: 2, H: 4, O: 2 },
  alcools: { C: 2, H: 6, O: 1 },
  amines: { C: 1, H: 5, N: 1 },
  aromatiques: { C: 6, H: 6 },
  "sels-ioniques": { Na: 1, Cl: 1 },
};

export function LabAtlas() {
  const d = useDict();
  const t = d.lab.atlas;
  const [familyId, setFamilyId] = useState<MoleculeFamilySpec["id"]>(MOLECULE_FAMILIES[0]?.id ?? "alcools");
  const family = MOLECULE_FAMILIES.find((f) => f.id === familyId) ?? MOLECULE_FAMILIES[0]!;
  const atoms = FAMILY_DEMO_ATOMS[family.id] ?? { C: 2, H: 6, O: 1 };
  const structure = useMemo(() => moleculeSchematic(atoms, family.id), [atoms, family.id]);
  const [visible, setVisible] = useState<number>(0);

  // Animation déterministe : apparition successive des atomes (1 par 260 ms), respect du
  // réglage « animations réduites » géré globalement par la feuille de style.
  useEffect(() => {
    setVisible(0);
    const total = structure.atoms.length;
    if (total === 0) return;
    const id = window.setInterval(() => {
      setVisible((v) => {
        if (v >= total) {
          window.clearInterval(id);
          return v;
        }
        return v + 1;
      });
    }, 260);
    return () => window.clearInterval(id);
  }, [structure]);

  const members = SPECIES.filter((s) => family.memberSpeciesIds.includes(s.id));

  return (
    <div className="lab-layout">
      <div className="stack">
        <Panel title={t.title}>
          <p className="small mut">{t.lead}</p>
          <ul className="lab-family-list lab-family-list--select" role="list">
            {MOLECULE_FAMILIES.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  aria-pressed={f.id === family.id}
                  className={`lab-family-btn ${f.id === family.id ? "lab-family-btn--on" : ""}`}
                  onClick={() => setFamilyId(f.id)}
                >
                  <span className="lab-family-dot" style={{ background: f.color }} />
                  <span>
                    <strong>{f.nameFr}</strong>
                    <span className="mut small mono" style={{ display: "block" }}>
                      {f.functionalGroups.join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={t.labware}>
          <p className="small mut">{t.labwareLead}</p>
          <ul className="lab-labware-list" role="list">
            {VESSELS.map((v) => (
              <li key={v.id}>
                <Icon name="beaker" size={16} />
                <div>
                  <strong>{v.labelFr}</strong> <Badge>{v.capacityMl} mL</Badge>
                  <div className="small mut">{v.usageFr}</div>
                </div>
              </li>
            ))}
            {LAB_TOOLS.map((tool) => (
              <li key={tool.id}>
                <Icon name={tool.icon === "beaker" ? "beaker" : tool.icon === "drop" ? "drop" : tool.icon === "gauge" ? "gauge" : tool.icon === "wave" ? "wave" : tool.icon === "flame" ? "flame" : tool.icon === "refresh" ? "refresh" : "ruler"} size={16} />
                <div>
                  <strong>{tool.labelFr}</strong> <Badge tone="cy">{tool.unit}</Badge>
                  <div className="small mut">{tool.usageFr}</div>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="stack">
        <Panel title={`${family.nameFr} — ${t.openScheme}`} notch>
          <p className="small mut">{family.descriptionFr}</p>
          <div className="row" style={{ marginBottom: 8 }}>
            <Badge tone="vio">{t.groups}</Badge>
            {family.functionalGroups.map((g) => (
              <Badge key={g} tone="cy">
                {g}
              </Badge>
            ))}
          </div>
          <MoleculeSchematic
            structure={structure}
            visibleAtoms={visible}
            labelFr={`Schéma animé de la famille ${family.nameFr}`}
            height={260}
          />
          <div className="row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn--sm" onClick={() => setVisible(structure.atoms.length)}>
              <Icon name="play" size={14} /> Tout afficher
            </button>
            <button type="button" className="btn btn--sm" onClick={() => setVisible(1)}>
              <Icon name="refresh" size={14} /> Rejouer l&apos;animation
            </button>
            <span className="mono small mut">
              {Math.min(visible, structure.atoms.length)} / {structure.atoms.length} atomes
            </span>
          </div>

          <h4 className="kicker" style={{ marginTop: 14 }}>
            {t.members}
          </h4>
          {members.length === 0 ? (
            <p className="small mut">Les molécules de cette famille se construisent dans l&apos;atelier de synthèse.</p>
          ) : (
            <ul className="lab-member-list">
              {members.map((m) => (
                <li key={m.id}>
                  <AtomChip symbol={m.formula.replace(/[0-9^+\-·]/g, "").slice(0, 2)} />
                  <span>
                    <strong>{m.labelFr}</strong>
                    <span className="mono small mut" style={{ display: "block" }}>
                      {m.formula}
                      {m.pka !== undefined ? ` · pKa ${m.pka}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t.elementCount}>
          <p className="small mut" style={{ marginBottom: 6 }}>
            {t.elementLead}
          </p>
          <Notice kind="info">
            Les masses atomiques utilisées par l&apos;atelier proviennent du jeu de données périodique embarqué (PubChem,
            statut « database »). Une masse manquante n&apos;est jamais estimée : la propriété devient « donnée
            indisponible ».
          </Notice>
        </Panel>
      </div>
    </div>
  );
}
