#!/usr/bin/env node
/**
 * Génère les manifestes des jeux de données scientifiques (cahier des charges §9.4, §14).
 *
 * Pour chaque jeu de données de `scientific-data/`, écrit dans `scientific-data/manifests/`
 * un fichier JSON décrivant : identifiant, version du jeu (date de récupération), schéma,
 * source et licence, nombre d'enregistrements, empreintes SHA-256 des fichiers,
 * transformations appliquées par NEXUS LAB et état de vérification.
 *
 * Les manifestes sont des fichiers générés et versionnés : à relancer après tout
 * `pnpm data:elements` / `pnpm data:molecules`. Ils ne contiennent aucune valeur
 * scientifique nouvelle, uniquement des métadonnées calculées à partir des fichiers.
 *
 * Usage : node scripts/build-manifests.mjs   (ou pnpm data:manifests)
 */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DATA = join(ROOT, "scientific-data");
const OUT = join(DATA, "manifests");

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const rel = (p) => p.slice(DATA.length + 1).split("\\").join("/");

function fileEntry(path) {
  const buf = readFileSync(path);
  return { path: rel(path), bytes: buf.length, sha256: sha256(buf) };
}

/* ---------- Tableau périodique ---------- */
function periodicTableManifest() {
  const file = join(DATA, "periodic-table", "elements.json");
  const ds = readJson(file);
  // Contrôles automatiques (le manifeste n'est pas écrit si l'un d'eux échoue)
  const zs = new Set(ds.elements.map((e) => e.atomicNumber));
  if (zs.size !== 118 || Math.min(...zs) !== 1 || Math.max(...zs) !== 118) throw new Error("Numéros atomiques 1..118 attendus, uniques");
  for (const el of ds.elements) {
    if (el.atomicWeight !== null && !(typeof el.atomicWeight === "number" && el.atomicWeight > 0)) throw new Error(`Masse atomique invalide pour ${el.symbol}`);
  }
  const missing = {};
  for (const el of ds.elements) {
    for (const [k, v] of Object.entries(el)) {
      if (v === null) missing[k] = (missing[k] ?? 0) + 1;
    }
  }
  return {
    manifestVersion: 1,
    datasetId: ds.datasetId,
    datasetVersion: ds.retrievedAt.slice(0, 10),
    schemaVersion: ds.schemaVersion,
    kind: "periodic-table",
    recordCount: ds.elements.length,
    units: ds.units,
    source: {
      id: ds.source.id,
      provider: ds.source.provider,
      title: ds.source.title,
      url: ds.source.url,
      documentationUrl: ds.source.documentationUrl,
      license: ds.source.license,
      retrievedAt: ds.source.retrievedAt,
    },
    transformations: [
      "Conversion des 17 colonnes PubChem (chaînes) en nombres ; chaîne vide → null (« donnée indisponible »).",
      "Groupe, période et bloc calculés par NEXUS LAB (convention 18 colonnes ; La/Ac en groupe 3 ; bloc f sans groupe).",
      "Noms français ajoutés depuis scripts/elements-fr.json (NEXUS LAB).",
      "Catégorie (famille) dérivée de GroupBlock PubChem.",
    ],
    verification: {
      status: "automated-checks",
      checks: [
        "scripts/fetch-elements.mjs : 118 lignes reçues, symboles uniques, nom français présent pour chaque Z",
        "scripts/build-manifests.mjs : numéros atomiques 1..118 uniques, masse atomique numérique strictement positive ou null",
        "apps/web/src/scientific/elements.test.ts : valeurs de référence connues, cohérence électrons = Z",
      ],
      note: "Aucune revue scientifique humaine indépendante : les valeurs sont celles de PubChem à la date de récupération.",
    },
    missingValuesByField: missing,
    files: [fileEntry(file)],
    generatedAt: new Date().toISOString(),
    generator: "scripts/build-manifests.mjs",
  };
}

/* ---------- Composés de référence ---------- */
function referenceCompoundsManifest() {
  const dir = join(DATA, "reference-compounds");
  const indexFile = join(dir, "index.json");
  const index = readJson(indexFile);
  const recordsDir = join(dir, "records");
  const recordFiles = readdirSync(recordsDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => join(recordsDir, f));
  let with3d = 0;
  const constructed3d = [];
  const withGeometry = [];
  const records = recordFiles.map((p) => {
    const r = readJson(p);
    const origin = r.structures?.sdf3d ? (r.structures.sdf3dOrigin ?? "pubchem-conformer") : null;
    if (origin === "pubchem-conformer") with3d += 1;
    else if (origin) constructed3d.push({ id: r.id, origin });
    if (r.geometry) withGeometry.push({ id: r.id, kind: r.geometry.kind, sourceId: r.geometry.sourceId });
    return { id: r.id, cid: r.cid, has3d: Boolean(r.structures?.sdf3d), sdf3dOrigin: origin, retrievedAt: r.provenance?.retrievedAt ?? null, ...fileEntry(p) };
  });
  const byId = new Map(records.map((r) => [r.id, r]));
  for (const m of index.molecules) {
    const rec = byId.get(m.id);
    if (!rec || rec.cid !== m.cid) throw new Error(`Index/fiche incohérents pour ${m.id}`);
  }
  if (index.molecules.length !== records.length) throw new Error("Nombre de fiches différent de l'index");
  return {
    manifestVersion: 1,
    datasetId: index.datasetId,
    datasetVersion: index.generatedAt.slice(0, 10),
    schemaVersion: index.schemaVersion,
    kind: "reference-compounds",
    recordCount: records.length,
    recordsWith3dConformer: with3d,
    recordsWithout3dConformer: records.filter((r) => r.sdf3dOrigin !== "pubchem-conformer").map((r) => r.id),
    recordsWith3dConstructed: constructed3d,
    recordsWithExperimentalGeometry: withGeometry,
    source: {
      provider: index.source.provider,
      documentationUrl: index.source.documentationUrl,
      license: index.source.license,
      endpoints: [
        "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/{cid}/property/.../JSON",
        "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/{cid}/SDF (2D)",
        "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/{cid}/SDF?record_type=3d (conformère calculé, absent pour certains composés)",
      ],
      ratePolicy: "Récupération à la construction uniquement (scripts/fetch-molecules.mjs), ≤ 5 requêtes/s, jamais pendant la navigation.",
    },
    transformations: [
      "Sélection fermée de composés (liste LIBRARY de scripts/fetch-molecules.mjs), slugs, noms français et catégories : NEXUS LAB.",
      "Propriétés et structures : PubChem sans modification de valeur ; statut « database » ; conformères 3D marqués « computed » (géométrie calculée par PubChem).",
      "Schéma 2 (scripts/build-3d-structures.mjs) : bloc `geometry` sourcé (re NIST WebBook pour 5 diatomiques ; paramètre de maille COD 9003308 pour NaCl) et structure 3D construite par NEXUS LAB uniquement pour les fiches sans conformère PubChem (origine explicite dans `structures.sdf3dOrigin`). Valeurs d'entrée : scripts/experimental-geometries.json (relevé manuel daté).",
    ],
    verification: {
      status: "automated-checks",
      checks: [
        "scripts/build-manifests.mjs : chaque entrée de l'index correspond à une fiche (identifiant et CID identiques)",
        "apps/web/src/scientific/sdf.test.ts et adapters.test.ts : SDF 2D de fiches de référence analysables (parser-v1), formules analysables (formula-v1)",
        "apps/web/src/scientific/structures3d.test.ts : structures 3D construites analysables, distances conformes aux valeurs sources (re, a/2) à 1e-4 Å près, charges ioniques et comptage des sites",
      ],
      note: "Aucune revue scientifique humaine indépendante.",
    },
    files: [fileEntry(indexFile), ...records],
    generatedAt: new Date().toISOString(),
    generator: "scripts/build-manifests.mjs",
  };
}

mkdirSync(OUT, { recursive: true });
const manifests = [
  ["periodic-table.manifest.json", periodicTableManifest()],
  ["reference-compounds.manifest.json", referenceCompoundsManifest()],
];
for (const [name, m] of manifests) {
  writeFileSync(join(OUT, name), JSON.stringify(m, null, 2) + "\n");
  console.log(`✔ ${rel(join(OUT, name))} — ${m.datasetId} v${m.datasetVersion}, ${m.recordCount} enregistrements`);
}
writeFileSync(
  join(OUT, "index.json"),
  JSON.stringify(
    {
      manifestVersion: 1,
      generatedAt: new Date().toISOString(),
      datasets: manifests.map(([file, m]) => ({ datasetId: m.datasetId, datasetVersion: m.datasetVersion, kind: m.kind, recordCount: m.recordCount, manifest: `manifests/${file}` })),
    },
    null,
    2,
  ) + "\n",
);
console.log("✔ manifests/index.json");
