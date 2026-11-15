#!/usr/bin/env node
/**
 * NEXUS LAB — scripts/build-3d-structures.mjs
 *
 * Complète les fiches de `scientific-data/reference-compounds/records/` avec :
 *   1. un bloc `geometry` sourcé (distances internucléaires expérimentales re du NIST
 *      pour les molécules diatomiques ; paramètre de maille mesuré pour les cristaux ioniques) ;
 *   2. une structure 3D construite par NEXUS LAB **uniquement** pour les fiches sans conformère
 *      PubChem (`structures.sdf3d === null`) :
 *        - diatomique  : deux atomes placés sur l'axe x à ±re/2 (géométrie idéale, re mesuré ; axe x = horizontal à l'écran) ;
 *        - cristal     : maille conventionnelle (27 sites, type NaCl/halite) construite à partir
 *                        du paramètre de maille a mesuré ; les traits relient les premiers voisins
 *                        (distance a/2) et ne sont pas des liaisons covalentes.
 *   3. `structures.sdf3dOrigin` explicite sur toutes les fiches (schéma 2) ;
 *   4. les entrées de provenance correspondantes (NIST WebBook, COD, Shannon 1976).
 *
 * Toutes les valeurs numériques proviennent de `scripts/experimental-geometries.json`
 * (relevé manuel daté). Le script est idempotent : il retire ses propres ajouts avant de
 * les régénérer. Les conformères PubChem existants ne sont jamais modifiés.
 *
 * Usage : node scripts/build-3d-structures.mjs   (puis node scripts/build-manifests.mjs)
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DATA = join(ROOT, "scientific-data", "reference-compounds");
const RECORDS = join(DATA, "records");
const TABLE = JSON.parse(readFileSync(join(__dirname, "experimental-geometries.json"), "utf8"));

const SCHEMA_VERSION = 2;
const GENERATED_PREFIX = /^(nist-webbook-|cod-|shannon-1976-)/;

const f10 = (x) => x.toFixed(4).padStart(10, " ");
const i3 = (n) => String(n).padStart(3, " ");
const chargeCode = (q) => ({ 3: 1, 2: 2, 1: 3, 0: 0, "-1": 5, "-2": 6, "-3": 7 })[String(q)] ?? 0;

/** Écrit un MOL/SDF V2000 minimal (3D) à partir d'atomes {symbol,x,y,z,charge} et de liaisons {a,b,order} (indices 1-based). */
function writeSdf({ title, comment, atoms, bonds, properties }) {
  const lines = [];
  lines.push(title);
  // Ligne 2 : programme (8 car.) + date + code dimension « 3D » (colonnes 21-22, convention MOL)
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, ""); // YYMMDD → MMDDYY peu importe : champ informatif
  lines.push(`  NEXUSLAB${stamp}00003D`);
  lines.push(comment);
  lines.push(`${i3(atoms.length)}${i3(bonds.length)}  0  0  0  0  0  0  0  0999 V2000`);
  for (const a of atoms) {
    lines.push(`${f10(a.x)}${f10(a.y)}${f10(a.z)} ${a.symbol.padEnd(3, " ")} 0${i3(chargeCode(a.charge ?? 0))}  0  0  0  0  0  0  0  0  0  0`);
  }
  for (const b of bonds) lines.push(`${i3(b.a)}${i3(b.b)}${i3(b.order)}  0  0  0  0`);
  const charged = atoms.map((a, i) => [i + 1, a.charge ?? 0]).filter(([, q]) => q !== 0);
  for (let k = 0; k < charged.length; k += 8) {
    const chunk = charged.slice(k, k + 8);
    lines.push(`M  CHG${i3(chunk.length)}${chunk.map(([idx, q]) => `${i3(idx)}${i3(q)}`).join("")}`);
  }
  lines.push("M  END");
  for (const [k, v] of Object.entries(properties ?? {})) {
    lines.push(`> <${k}>`, String(v), "");
  }
  lines.push("$$$$");
  return lines.join("\n") + "\n";
}

function diatomicSdf(slug, spec) {
  const half = spec.re_A / 2;
  return writeSdf({
    title: `${slug} — NEXUS LAB, géométrie construite à partir de re (NIST)`,
    comment: `re = ${spec.re_A} A (${spec.electronicState}), NIST WebBook ${spec.nistId}`,
    atoms: [
      { symbol: spec.atoms[0], x: -half, y: 0, z: 0, charge: 0 },
      { symbol: spec.atoms[1], x: half, y: 0, z: 0, charge: 0 },
    ],
    bonds: [{ a: 1, b: 2, order: spec.bondOrder }],
    properties: {
      NEXUS_LAB_ORIGIN: "nexus-diatomic-from-measured-re",
      NEXUS_LAB_RE_ANGSTROM: spec.re_A,
      NEXUS_LAB_SOURCE: spec.nistUrl,
    },
  });
}

/**
 * Maille conventionnelle de type NaCl : 27 sites aux positions (i, j, k)·a/2, i,j,k ∈ {0,1,2},
 * centrée sur l'origine. Parité (i+j+k) paire → ion placé en (0,0,0) dans la source ; impaire → l'autre.
 */
function rockSaltUnitCellSdf(slug, spec) {
  const a = spec.a_A;
  const half = a / 2;
  const [originIon, otherIon] = Object.entries(spec.sites).sort((x, y) => x[1][0] + x[1][1] + x[1][2] - (y[1][0] + y[1][1] + y[1][2]));
  const atoms = [];
  const indexOf = new Map();
  for (let i = 0; i <= 2; i++)
    for (let j = 0; j <= 2; j++)
      for (let k = 0; k <= 2; k++) {
        const symbol = (i + j + k) % 2 === 0 ? originIon[0] : otherIon[0];
        atoms.push({ symbol, x: (i - 1) * half, y: (j - 1) * half, z: (k - 1) * half, charge: spec.ionCharges[symbol] ?? 0 });
        indexOf.set(`${i},${j},${k}`, atoms.length);
      }
  const bonds = [];
  for (let i = 0; i <= 2; i++)
    for (let j = 0; j <= 2; j++)
      for (let k = 0; k <= 2; k++) {
        const from = indexOf.get(`${i},${j},${k}`);
        if (i < 2) bonds.push({ a: from, b: indexOf.get(`${i + 1},${j},${k}`), order: 1 });
        if (j < 2) bonds.push({ a: from, b: indexOf.get(`${i},${j + 1},${k}`), order: 1 });
        if (k < 2) bonds.push({ a: from, b: indexOf.get(`${i},${j},${k + 1}`), order: 1 });
      }
  return writeSdf({
    title: `${slug} — NEXUS LAB, maille conventionnelle construite à partir de a (COD ${spec.codId})`,
    comment: `a = ${a} A, ${spec.spaceGroup}, T = ${spec.temperature_K} K ; traits = contacts premiers voisins (a/2), pas des liaisons covalentes`,
    atoms,
    bonds,
    properties: {
      NEXUS_LAB_ORIGIN: "nexus-unit-cell-from-measured-lattice",
      NEXUS_LAB_LATTICE_A_ANGSTROM: a,
      NEXUS_LAB_SOURCE: spec.cifUrl,
    },
  });
}

function round(x, digits) {
  return Number(x.toFixed(digits));
}

function main() {
  const files = readdirSync(RECORDS).filter((f) => f.endsWith(".json"));
  const indexPath = join(DATA, "index.json");
  const index = JSON.parse(readFileSync(indexPath, "utf8"));
  const summaries = new Map(index.molecules.map((m) => [m.id, m]));
  const retrievedAt = TABLE.retrievedAt;
  let generated = 0;
  let annotated = 0;

  for (const file of files) {
    const path = join(RECORDS, file);
    const rec = JSON.parse(readFileSync(path, "utf8"));
    const slug = rec.id;

    // Idempotence : on retire les ajouts précédents de ce script.
    rec.provenance = rec.provenance.filter((p) => !GENERATED_PREFIX.test(p.id));
    delete rec.geometry;
    if (rec.structures.sdf3dOrigin && rec.structures.sdf3dOrigin !== "pubchem-conformer") rec.structures.sdf3d = null;
    delete rec.structures.sdf3dOrigin;

    const dia = TABLE.diatomics[slug];
    const lat = TABLE.lattices[slug];

    if (dia) {
      if (dia.cid !== rec.cid) throw new Error(`CID incohérent pour ${slug} (${dia.cid} ≠ ${rec.cid})`);
      const sourceId = `nist-webbook-${dia.nistId}-diatomic-constants`;
      rec.geometry = {
        kind: "diatomic",
        status: "measured",
        sourceId,
        internuclearDistance_A: dia.re_A,
        electronicState: dia.electronicState,
        note: "Distance internucléaire d'équilibre re de l'état électronique fondamental (spectroscopie), telle que publiée par le NIST (compilation Huber & Herzberg).",
      };
      rec.provenance.push({
        id: sourceId,
        provider: TABLE.diatomicsSource.provider,
        recordId: dia.nistId,
        title: `Constantes de la molécule diatomique ${dia.atoms.join("")} — re = ${dia.re_A} Å (${dia.electronicState})`,
        url: dia.nistUrl,
        documentationUrl: TABLE.diatomicsSource.documentationUrl,
        retrievedAt,
        license: TABLE.diatomicsSource.license,
        notes: `${TABLE.diatomicsSource.compiledBy}. ${TABLE.diatomicsSource.quantity}. Valeur relevée manuellement dans le tableau « Constants of diatomic molecules » (ligne de l'état X).`,
        verification: "unverified",
      });
      annotated += 1;
      if (!rec.structures.sdf3d) {
        rec.structures.sdf3d = diatomicSdf(slug, dia);
        rec.structures.sdf3dOrigin = "nexus-diatomic-from-measured-re";
        rec.provenance.push({
          id: `nist-webbook-${dia.nistId}-structure-3d-nexus`,
          provider: "NEXUS LAB (construction géométrique)",
          recordId: `CID ${rec.cid}`,
          title: "Structure 3D construite : deux atomes sur l'axe x à ±re/2",
          retrievedAt,
          license: "MIT (fichier généré par scripts/build-3d-structures.mjs)",
          notes: "PubChem ne fournit pas de conformère 3D pour cette entrée. La géométrie affichée n'est pas un calcul de chimie quantique : c'est la distance expérimentale re appliquée à une molécule linéaire à deux atomes.",
          transformations: ["Placement des deux atomes à (−re/2, 0, 0) et (+re/2, 0, 0) ; ordre de liaison repris de la structure 2D PubChem."],
          verification: "automated",
        });
        generated += 1;
      }
    }

    if (lat) {
      if (lat.cid !== rec.cid) throw new Error(`CID incohérent pour ${slug} (${lat.cid} ≠ ${rec.cid})`);
      const codSourceId = `cod-${lat.codId}-halite-lattice`;
      const shannonId = `shannon-1976-ionic-radii`;
      rec.geometry = {
        kind: "crystal-unit-cell",
        status: "measured",
        sourceId: codSourceId,
        latticeParameter_A: lat.a_A,
        nearestNeighbourDistance_A: round(lat.a_A / 2, 5),
        spaceGroup: lat.spaceGroup,
        temperature_K: lat.temperature_K,
        ionicRadii_A: lat.ionicRadii_A,
        note: `Paramètre de maille a mesuré par diffraction (${lat.mineral}, T = ${lat.temperature_K} K, P = ${lat.pressure}). La distance premier voisin a/2 est déduite de a (calcul trivial, pas une mesure indépendante).`,
      };
      rec.provenance.push(
        {
          id: codSourceId,
          provider: TABLE.latticesSource.provider,
          recordId: `COD ${lat.codId} (AMCSD ${lat.amcsdId})`,
          title: `${lat.mineral} — a = ${lat.a_A} Å, ${lat.spaceGroup}`,
          url: lat.codUrl,
          apiUrl: lat.cifUrl,
          documentationUrl: TABLE.latticesSource.documentationUrl,
          retrievedAt,
          license: TABLE.latticesSource.license,
          notes: lat.reference,
          verification: "unverified",
        },
        {
          id: shannonId,
          provider: "Shannon (1976), via Database of Ionic Radii (Imperial College London)",
          title: `Rayons ioniques effectifs (coordinence VI) : ${Object.entries(lat.ionicRadii_A)
            .map(([s, r]) => `${s} ${r} Å`)
            .join(", ")}`,
          url: lat.ionicRadiiSource.consultedVia.split(" — ").pop(),
          retrievedAt,
          license: "Valeurs publiées (Acta Cryst. A32, 751–767) — citation demandée",
          notes: `${lat.ionicRadiiSource.reference} Coordinence : ${lat.ionicRadiiSource.coordination}. Utilisés uniquement pour la représentation « espace rempli » de la maille.`,
          verification: "unverified",
        },
        {
          id: `cod-${lat.codId}-structure-3d-nexus`,
          provider: "NEXUS LAB (construction géométrique)",
          recordId: `CID ${rec.cid}`,
          title: "Structure 3D construite : maille conventionnelle (27 sites) de type NaCl",
          retrievedAt,
          license: "MIT (fichier généré par scripts/build-3d-structures.mjs)",
          notes: "PubChem ne fournit pas de conformère 3D pour ce composé ionique, qui n'existe pas sous forme de molécule NaCl à l'état solide. La maille affichée est une géométrie idéale (positions de Wyckoff 4a/4b, sans agitation thermique). Les traits relient les premiers voisins Na⁺–Cl⁻ (a/2) et ne représentent pas des liaisons covalentes.",
          transformations: ["27 sites aux positions (i, j, k)·a/2 pour i, j, k ∈ {0, 1, 2}, centrés sur l'origine ; parité de i+j+k → espèce ionique ; charges formelles +1/−1 ; 54 contacts premiers voisins écrits comme liaisons d'ordre 1."],
          verification: "automated",
        },
      );
      if (!rec.structures.sdf3d) {
        rec.structures.sdf3d = rockSaltUnitCellSdf(slug, lat);
        rec.structures.sdf3dOrigin = "nexus-unit-cell-from-measured-lattice";
        generated += 1;
      }
      annotated += 1;
    }

    if (rec.structures.sdf3d && !rec.structures.sdf3dOrigin) rec.structures.sdf3dOrigin = "pubchem-conformer";
    rec.schemaVersion = SCHEMA_VERSION;
    writeFileSync(path, JSON.stringify(rec, null, 1) + "\n");

    const s = summaries.get(slug);
    if (!s) throw new Error(`Fiche ${slug} absente de l'index`);
    s.has3d = Boolean(rec.structures.sdf3d);
    if (rec.structures.sdf3dOrigin) s.sdf3dOrigin = rec.structures.sdf3dOrigin;
    else delete s.sdf3dOrigin;
  }

  index.schemaVersion = SCHEMA_VERSION;
  index.source.notes =
    "Sélection, slugs, noms français et catégories : NEXUS LAB. Données chimiques et structures : PubChem. Géométries expérimentales (re, paramètre de maille) : NIST WebBook et COD (scripts/experimental-geometries.json). Structures 3D construites par NEXUS LAB uniquement pour les fiches sans conformère PubChem (origine explicite dans sdf3dOrigin).";
  writeFileSync(indexPath, JSON.stringify(index, null, 1) + "\n");
  console.log(`✓ ${files.length} fiches relues — ${annotated} annotées (geometry), ${generated} structures 3D construites (schéma ${SCHEMA_VERSION}).`);
  console.log("→ Relancer : node scripts/build-manifests.mjs");
}

main();
