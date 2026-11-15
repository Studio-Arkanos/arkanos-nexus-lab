#!/usr/bin/env node
/**
 * NEXUS LAB — scripts/fetch-elements.mjs
 *
 * Télécharge le tableau périodique de PubChem (PUG REST, endpoint "periodictable")
 * et produit `src/data/elements.json` : 118 éléments, données brutes conservées
 * avec unités et provenance, enrichies de :
 *   - nom français (scripts/elements-fr.json, liste vérifiée) ;
 *   - groupe, période et bloc, calculés de façon déterministe à partir du numéro
 *     atomique (convention du tableau à 18 colonnes : La et Ac en groupe 3,
 *     Ce–Lu et Th–Lr en bloc f sans numéro de groupe).
 *
 * Aucune valeur n'est inventée : une cellule vide chez PubChem devient `null`.
 *
 * Source : https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON
 * Documentation : https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest
 * Licence des données : PubChem est une ressource du domaine public (NCBI/NLM),
 * réutilisation libre avec citation. Voir DATA_SOURCES.md.
 */
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SOURCE_URL = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON";
const OUT = resolve(__dirname, "../scientific-data/periodic-table/elements.json");

/** Période à partir du numéro atomique. */
function periodOf(z) {
  if (z <= 2) return 1;
  if (z <= 10) return 2;
  if (z <= 18) return 3;
  if (z <= 36) return 4;
  if (z <= 54) return 5;
  if (z <= 86) return 6;
  return 7;
}

/**
 * Groupe (1–18) ou null pour le bloc f (Ce–Lu, Th–Lr).
 * Convention : tableau à 18 colonnes, La (57) et Ac (89) en groupe 3.
 */
function groupOf(z) {
  if (z === 1) return 1;
  if (z === 2) return 18;
  if (z === 3 || z === 11 || z === 19 || z === 37 || z === 55 || z === 87) return 1;
  if (z === 4 || z === 12 || z === 20 || z === 38 || z === 56 || z === 88) return 2;
  if (z >= 5 && z <= 10) return 13 + (z - 5);
  if (z >= 13 && z <= 18) return 13 + (z - 13);
  if (z >= 21 && z <= 36) return 3 + (z - 21);
  if (z >= 39 && z <= 54) return 3 + (z - 39);
  if (z === 57) return 3;
  if (z >= 58 && z <= 71) return null; // lanthanides (bloc f)
  if (z >= 72 && z <= 86) return 4 + (z - 72);
  if (z === 89) return 3;
  if (z >= 90 && z <= 103) return null; // actinides (bloc f)
  if (z >= 104 && z <= 118) return 4 + (z - 104);
  throw new Error(`Numéro atomique hors domaine : ${z}`);
}

/** Bloc s/p/d/f selon la position conventionnelle. */
function blockOf(z, group) {
  if (z === 2) return "s";
  if (group === null) return "f";
  if (group <= 2) return "s";
  if (group >= 13) return "p";
  return "d";
}

function num(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function str(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

async function main() {
  const retrievedAt = new Date().toISOString();
  console.log(`→ Téléchargement ${SOURCE_URL}`);
  const res = await fetch(SOURCE_URL, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`PubChem HTTP ${res.status}`);
  const json = await res.json();
  const columns = json.Table.Columns.Column;
  const rows = json.Table.Row;
  if (rows.length !== 118) throw new Error(`118 lignes attendues, reçu ${rows.length}`);

  const fr = JSON.parse(await readFile(resolve(__dirname, "elements-fr.json"), "utf8"));

  const idx = Object.fromEntries(columns.map((c, i) => [c, i]));
  const get = (cells, name) => cells[idx[name]];

  const elements = rows.map((row) => {
    const c = row.Cell;
    const z = Number(get(c, "AtomicNumber"));
    const group = groupOf(z);
    const period = periodOf(z);
    const electronConfiguration = str(get(c, "ElectronConfiguration"));
    const frName = fr[String(z)];
    if (!frName) throw new Error(`Nom français manquant pour Z=${z}`);
    return {
      atomicNumber: z,
      symbol: str(get(c, "Symbol")),
      name: str(get(c, "Name")),
      nameFr: frName,
      atomicWeight: num(get(c, "AtomicWeight")),
      atomicWeightRaw: str(get(c, "AtomicWeight")),
      group,
      period,
      block: blockOf(z, group),
      category: str(get(c, "GroupBlock")),
      electronConfiguration,
      electronConfigurationPredicted: electronConfiguration
        ? /predicted/i.test(electronConfiguration)
        : false,
      electronegativity: num(get(c, "Electronegativity")),
      atomicRadius_pm: num(get(c, "AtomicRadius")),
      ionizationEnergy_eV: num(get(c, "IonizationEnergy")),
      electronAffinity_eV: num(get(c, "ElectronAffinity")),
      oxidationStates: str(get(c, "OxidationStates")),
      standardState: str(get(c, "StandardState")),
      meltingPoint_K: num(get(c, "MeltingPoint")),
      boilingPoint_K: num(get(c, "BoilingPoint")),
      density_g_cm3: num(get(c, "Density")),
      yearDiscovered: str(get(c, "YearDiscovered")),
      cpkHexColor: str(get(c, "CPKHexColor")),
    };
  });

  // Contrôles d'intégrité
  const symbols = new Set(elements.map((e) => e.symbol));
  if (symbols.size !== 118) throw new Error("Symboles non uniques");
  elements.forEach((e, i) => {
    if (e.atomicNumber !== i + 1) throw new Error(`Ordre incohérent à l'index ${i}`);
  });

  const dataset = {
    schemaVersion: 1,
    datasetId: "nexus-lab.elements",
    retrievedAt,
    source: {
      id: "pubchem-periodic-table",
      provider: "PubChem (NCBI/NLM)",
      title: "PubChem Periodic Table (PUG REST)",
      url: SOURCE_URL,
      documentationUrl: "https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest",
      license: "Domaine public (données gouvernementales américaines) — citation demandée",
      retrievedAt,
      notes:
        "Unités telles que publiées par PubChem : masse atomique (u, valeurs conventionnelles IUPAC), rayon atomique (pm, van der Waals), énergie d'ionisation (eV), affinité électronique (eV), points de fusion/ébullition (K), masse volumique (g/cm³ ; pour les gaz, à 0 °C et 1 atm selon PubChem). Groupe, période et bloc calculés par NEXUS LAB (convention 18 colonnes). Noms français ajoutés par NEXUS LAB.",
    },
    units: {
      atomicWeight: "u",
      atomicRadius_pm: "pm",
      ionizationEnergy_eV: "eV",
      electronAffinity_eV: "eV",
      meltingPoint_K: "K",
      boilingPoint_K: "K",
      density_g_cm3: "g/cm³",
    },
    elements,
  };

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(dataset, null, 1) + "\n", "utf8");
  const missing = {};
  for (const key of ["atomicWeight", "electronegativity", "meltingPoint_K", "boilingPoint_K", "density_g_cm3", "atomicRadius_pm"]) {
    missing[key] = elements.filter((e) => e[key] === null).length;
  }
  console.log(`✓ ${elements.length} éléments écrits dans ${OUT}`);
  console.log("  Valeurs absentes (null) par propriété :", missing);
}

main().catch((err) => {
  console.error("✗ Échec :", err.message);
  process.exit(1);
});
