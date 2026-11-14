#!/usr/bin/env node
/**
 * NEXUS LAB — scripts/fetch-molecules.mjs
 *
 * Construit la bibliothèque moléculaire initiale à partir de PubChem (PUG REST).
 * Pour chaque composé de la liste `LIBRARY` :
 *   - propriétés (formule, masse molaire, SMILES, InChI, InChIKey, charge, …) ;
 *   - structure 2D (SDF, coordonnées de dessin PubChem) ;
 *   - conformère 3D (SDF) s'il existe — sinon `null`, jamais inventé.
 *
 * Sorties :
 *   src/data/molecules/index.json              (index léger, chargé au démarrage)
 *   src/data/molecules/records/<slug>.json      (fiche complète, chargée à la demande)
 *
 * Respecte la politique d'usage de PubChem (≤ 5 requêtes/s) : requêtes séquentielles
 * espacées de 350 ms. Documentation : https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest
 */
import { writeFile, mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug";
const OUT_DIR = resolve(__dirname, "../scientific-data/reference-compounds");
const RECORDS_DIR = resolve(OUT_DIR, "records");
const DELAY_MS = 350;

/**
 * Bibliothèque pédagogique initiale : composés courants, enseignés au collège,
 * lycée et premier cycle universitaire. Les noms français et la catégorie sont
 * fournis par NEXUS LAB ; toutes les données chimiques proviennent de PubChem.
 */
const LIBRARY = [
  { slug: "eau", cid: 962, nameFr: "Eau", category: "inorganique" },
  { slug: "dioxyde-de-carbone", cid: 280, nameFr: "Dioxyde de carbone", category: "inorganique" },
  { slug: "dihydrogene", cid: 783, nameFr: "Dihydrogène", category: "inorganique" },
  { slug: "dioxygene", cid: 977, nameFr: "Dioxygène", category: "inorganique" },
  { slug: "diazote", cid: 947, nameFr: "Diazote", category: "inorganique" },
  { slug: "ammoniac", cid: 222, nameFr: "Ammoniac", category: "inorganique" },
  { slug: "monoxyde-de-carbone", cid: 281, nameFr: "Monoxyde de carbone", category: "inorganique" },
  { slug: "peroxyde-d-hydrogene", cid: 784, nameFr: "Peroxyde d'hydrogène", category: "inorganique" },
  { slug: "chlorure-d-hydrogene", cid: 313, nameFr: "Chlorure d'hydrogène", category: "inorganique" },
  { slug: "chlorure-de-sodium", cid: 5234, nameFr: "Chlorure de sodium", category: "sel-ionique" },
  { slug: "methane", cid: 297, nameFr: "Méthane", category: "hydrocarbure" },
  { slug: "ethene", cid: 6325, nameFr: "Éthène (éthylène)", category: "hydrocarbure" },
  { slug: "ethyne", cid: 6326, nameFr: "Éthyne (acétylène)", category: "hydrocarbure" },
  { slug: "propane", cid: 6334, nameFr: "Propane", category: "hydrocarbure" },
  { slug: "benzene", cid: 241, nameFr: "Benzène", category: "hydrocarbure" },
  { slug: "methanol", cid: 887, nameFr: "Méthanol", category: "alcool" },
  { slug: "ethanol", cid: 702, nameFr: "Éthanol", category: "alcool" },
  { slug: "acetone", cid: 180, nameFr: "Acétone (propanone)", category: "cetone" },
  { slug: "acide-acetique", cid: 176, nameFr: "Acide acétique (éthanoïque)", category: "acide-carboxylique" },
  { slug: "acide-citrique", cid: 311, nameFr: "Acide citrique", category: "acide-carboxylique" },
  { slug: "uree", cid: 1176, nameFr: "Urée", category: "biomolecule" },
  { slug: "glycine", cid: 750, nameFr: "Glycine", category: "acide-amine" },
  { slug: "glucose", cid: 5793, nameFr: "D-Glucose", category: "glucide" },
  { slug: "saccharose", cid: 5988, nameFr: "Saccharose", category: "glucide" },
  { slug: "acide-ascorbique", cid: 54670067, nameFr: "Acide ascorbique (vitamine C)", category: "biomolecule" },
  { slug: "cholesterol", cid: 5997, nameFr: "Cholestérol", category: "biomolecule" },
  { slug: "cafeine", cid: 2519, nameFr: "Caféine", category: "molecule-d-interet" },
  { slug: "aspirine", cid: 2244, nameFr: "Aspirine (acide acétylsalicylique)", category: "molecule-d-interet" },
  { slug: "paracetamol", cid: 1983, nameFr: "Paracétamol", category: "molecule-d-interet" },
  { slug: "ibuprofene", cid: 3672, nameFr: "Ibuprofène", category: "molecule-d-interet" },
];

const PROPS = [
  "MolecularFormula",
  "MolecularWeight",
  "ExactMass",
  "MonoisotopicMass",
  "IUPACName",
  "Title",
  "SMILES",
  "ConnectivitySMILES",
  "InChI",
  "InChIKey",
  "Charge",
  "XLogP",
  "TPSA",
  "HBondDonorCount",
  "HBondAcceptorCount",
  "RotatableBondCount",
  "HeavyAtomCount",
].join(",");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url) {
  await sleep(DELAY_MS);
  const res = await fetch(url);
  if (res.status === 404) return { status: 404, text: null };
  if (!res.ok) throw new Error(`HTTP ${res.status} pour ${url}`);
  return { status: 200, text: await res.text() };
}

function numOrNull(v) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function main() {
  await rm(RECORDS_DIR, { recursive: true, force: true });
  await mkdir(RECORDS_DIR, { recursive: true });
  const index = [];
  for (const entry of LIBRARY) {
    const retrievedAt = new Date().toISOString();
    process.stdout.write(`→ CID ${entry.cid} (${entry.nameFr}) … `);
    const propUrl = `${BASE}/compound/cid/${entry.cid}/property/${PROPS}/JSON`;
    const { text: propText } = await getText(propUrl);
    const p = JSON.parse(propText).PropertyTable.Properties[0];

    const sdf2dUrl = `${BASE}/compound/cid/${entry.cid}/SDF`;
    const sdf3dUrl = `${BASE}/compound/cid/${entry.cid}/SDF?record_type=3d`;
    const sdf2d = await getText(sdf2dUrl);
    const sdf3d = await getText(sdf3dUrl);

    const record = {
      schemaVersion: 1,
      id: entry.slug,
      cid: entry.cid,
      nameFr: entry.nameFr,
      title: p.Title ?? null,
      iupacName: p.IUPACName ?? null,
      category: entry.category,
      formula: p.MolecularFormula ?? null,
      molecularWeight: numOrNull(p.MolecularWeight),
      exactMass: numOrNull(p.ExactMass),
      monoisotopicMass: numOrNull(p.MonoisotopicMass),
      smiles: p.SMILES ?? null,
      connectivitySmiles: p.ConnectivitySMILES ?? null,
      inchi: p.InChI ?? null,
      inchikey: p.InChIKey ?? null,
      charge: numOrNull(p.Charge),
      xlogp: numOrNull(p.XLogP),
      tpsa: numOrNull(p.TPSA),
      hBondDonorCount: numOrNull(p.HBondDonorCount),
      hBondAcceptorCount: numOrNull(p.HBondAcceptorCount),
      rotatableBondCount: numOrNull(p.RotatableBondCount),
      heavyAtomCount: numOrNull(p.HeavyAtomCount),
      structures: {
        sdf2d: sdf2d.text,
        sdf3d: sdf3d.text, // null si PubChem n'a pas de conformère 3D
      },
      provenance: [
        {
          id: `pubchem-cid-${entry.cid}-properties`,
          provider: "PubChem (NCBI/NLM)",
          recordId: `CID ${entry.cid}`,
          title: "PubChem Compound — propriétés calculées",
          url: `https://pubchem.ncbi.nlm.nih.gov/compound/${entry.cid}`,
          apiUrl: propUrl,
          retrievedAt,
          license: "Domaine public — citation demandée",
          notes:
            "MolecularWeight, ExactMass, XLogP, TPSA, compteurs : valeurs calculées par PubChem (statut « base de données »).",
        },
        {
          id: `pubchem-cid-${entry.cid}-sdf2d`,
          provider: "PubChem (NCBI/NLM)",
          recordId: `CID ${entry.cid}`,
          title: "Structure 2D (SDF, coordonnées de dessin)",
          url: sdf2dUrl,
          retrievedAt,
          license: "Domaine public — citation demandée",
        },
        ...(sdf3d.text
          ? [
              {
                id: `pubchem-cid-${entry.cid}-sdf3d`,
                provider: "PubChem (NCBI/NLM)",
                recordId: `CID ${entry.cid}`,
                title: "Conformère 3D (SDF) — géométrie calculée par PubChem",
                url: sdf3dUrl,
                retrievedAt,
                license: "Domaine public — citation demandée",
                notes:
                  "Conformère théorique généré par PubChem ; ce n'est pas une structure expérimentale.",
              },
            ]
          : []),
      ],
    };

    await writeFile(resolve(RECORDS_DIR, `${entry.slug}.json`), JSON.stringify(record, null, 1) + "\n");
    index.push({
      id: entry.slug,
      cid: entry.cid,
      nameFr: entry.nameFr,
      title: record.title,
      iupacName: record.iupacName,
      formula: record.formula,
      molecularWeight: record.molecularWeight,
      category: entry.category,
      has2d: Boolean(sdf2d.text),
      has3d: Boolean(sdf3d.text),
      inchikey: record.inchikey,
    });
    console.log(`ok — ${record.formula}, 2D:${sdf2d.text ? "oui" : "non"}, 3D:${sdf3d.text ? "oui" : "non"}`);
  }

  const indexDoc = {
    schemaVersion: 1,
    datasetId: "nexus-lab.molecules.initial-library",
    generatedAt: new Date().toISOString(),
    source: {
      provider: "PubChem (NCBI/NLM)",
      documentationUrl: "https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest",
      license: "Domaine public — citation demandée",
      notes:
        "Sélection, slugs, noms français et catégories : NEXUS LAB. Données chimiques et structures : PubChem.",
    },
    count: index.length,
    molecules: index,
  };
  await writeFile(resolve(OUT_DIR, "index.json"), JSON.stringify(indexDoc, null, 1) + "\n");
  console.log(`✓ ${index.length} molécules écrites dans ${OUT_DIR}`);
}

main().catch((err) => {
  console.error("✗ Échec :", err.message);
  process.exit(1);
});
