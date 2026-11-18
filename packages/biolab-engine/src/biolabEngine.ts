/**
 * Moteur de simulation biochimique et biologique abstraite (`biolab-simulator`, niveau L3).
 *
 * Scénarios préconstruits, déterministes et reproductibles uniquement :
 * - `enzyme-kinetics` : Michaelis-Menten + inhibition compétitive schématique ;
 * - `membrane-osmosis` : pression osmotique de van 't Hoff + variation de volume schématique ;
 * - `central-dogma` : transcription ADN -> ARNm et traduction via le code génétique standard ;
 * - `cellular-respiration` : bilan stœchiométrique scolaire abstrait de l'ATP/NADH/CO₂.
 */
import {
  finishMetadata,
  startMetadata,
  type EngineContext,
  type EngineResult,
  type ScientificEngine,
  type ValidationIssue,
  type ValidationResult,
} from "@nexus-lab/simulation-contracts";
import { checkBioLabSafety } from "./safety";
import type {
  BioLabInput,
  BioLabOutput,
  BioScenarioId,
  BioScenarioSpec,
  BioSeries,
  CentralDogmaInput,
  CellularRespirationInput,
  EnzymeKineticsInput,
  MembraneOsmosisInput,
} from "./types";

export const BIOLAB_ENGINE_ID = "biolab-simulator";
export const BIOLAB_ENGINE_VERSION = "1.0.0";

const GAS_CONSTANT_R = 8.314462618; // J·mol⁻¹·K⁻¹ (exact SI 2019 / CODATA)

/** Code génétique standard complet (64 codons ARNm -> acide aminé 3 lettres / 1 lettre). */
const GENETIC_CODE: Record<string, { aa3: string; aa1: string }> = {
  UUU: { aa3: "Phe", aa1: "F" }, UUC: { aa3: "Phe", aa1: "F" },
  UUA: { aa3: "Leu", aa1: "L" }, UUG: { aa3: "Leu", aa1: "L" },
  CUU: { aa3: "Leu", aa1: "L" }, CUC: { aa3: "Leu", aa1: "L" },
  CUA: { aa3: "Leu", aa1: "L" }, CUG: { aa3: "Leu", aa1: "L" },
  AUU: { aa3: "Ile", aa1: "I" }, AUC: { aa3: "Ile", aa1: "I" }, AUA: { aa3: "Ile", aa1: "I" },
  AUG: { aa3: "Met", aa1: "M" },
  GUU: { aa3: "Val", aa1: "V" }, GUC: { aa3: "Val", aa1: "V" },
  GUA: { aa3: "Val", aa1: "V" }, GUG: { aa3: "Val", aa1: "V" },
  UCU: { aa3: "Ser", aa1: "S" }, UCC: { aa3: "Ser", aa1: "S" },
  UCA: { aa3: "Ser", aa1: "S" }, UCG: { aa3: "Ser", aa1: "S" },
  AGU: { aa3: "Ser", aa1: "S" }, AGC: { aa3: "Ser", aa1: "S" },
  CCU: { aa3: "Pro", aa1: "P" }, CCC: { aa3: "Pro", aa1: "P" },
  CCA: { aa3: "Pro", aa1: "P" }, CCG: { aa3: "Pro", aa1: "P" },
  ACU: { aa3: "Thr", aa1: "T" }, ACC: { aa3: "Thr", aa1: "T" },
  ACA: { aa3: "Thr", aa1: "T" }, ACG: { aa3: "Thr", aa1: "T" },
  GCU: { aa3: "Ala", aa1: "A" }, GCC: { aa3: "Ala", aa1: "A" },
  GCA: { aa3: "Ala", aa1: "A" }, GCG: { aa3: "Ala", aa1: "A" },
  UAU: { aa3: "Tyr", aa1: "Y" }, UAC: { aa3: "Tyr", aa1: "Y" },
  UAA: { aa3: "STOP", aa1: "*" }, UAG: { aa3: "STOP", aa1: "*" },
  CAU: { aa3: "His", aa1: "H" }, CAC: { aa3: "His", aa1: "H" },
  CAA: { aa3: "Gln", aa1: "Q" }, CAG: { aa3: "Gln", aa1: "Q" },
  AAU: { aa3: "Asn", aa1: "N" }, AAC: { aa3: "Asn", aa1: "N" },
  AAA: { aa3: "Lys", aa1: "K" }, AAG: { aa3: "Lys", aa1: "K" },
  GAU: { aa3: "Asp", aa1: "D" }, GAC: { aa3: "Asp", aa1: "D" },
  GAA: { aa3: "Glu", aa1: "E" }, GAG: { aa3: "Glu", aa1: "E" },
  UGU: { aa3: "Cys", aa1: "C" }, UGC: { aa3: "Cys", aa1: "C" },
  UGA: { aa3: "STOP", aa1: "*" },
  UGG: { aa3: "Trp", aa1: "W" },
  CGU: { aa3: "Arg", aa1: "R" }, CGC: { aa3: "Arg", aa1: "R" },
  CGA: { aa3: "Arg", aa1: "R" }, CGG: { aa3: "Arg", aa1: "R" },
  AGA: { aa3: "Arg", aa1: "R" }, AGG: { aa3: "Arg", aa1: "R" },
  GGU: { aa3: "Gly", aa1: "G" }, GGC: { aa3: "Gly", aa1: "G" },
  GGA: { aa3: "Gly", aa1: "G" }, GGG: { aa3: "Gly", aa1: "G" },
};

export const BIO_SCENARIOS: readonly BioScenarioSpec[] = [
  {
    id: "enzyme-kinetics",
    title: "Cinétique enzymatique abstraite (Michaelis-Menten)",
    subtitle: "Vitesse initiale théorique v₀ = Vmax·[S] / (Km + [S]) avec inhibition compétitive schématique.",
    category: "Enzymologie",
    disclosure: {
      phenomenon: "Catalyse enzymatique à un substrat en régime quasi-stationnaire.",
      abstractionLevel: "L3 — Modèle cinétique hyperbolique idéalisé (1913, Briggs-Haldane).",
      representedVariables: ["Concentration de substrat [S]", "Vmax théorique", "Km", "Rapport d'inhibition compétitive [I]/Ki"],
      ignoredVariables: ["pH, force ionique et dénaturation thermique", "Allostérie et coopérativité", "Épuisement du substrat au cours du temps"],
      dataUsed: "Paramètres numériques pédagogiques choisis dans un intervalle sûr.",
      validityLimits: [
        "Valide uniquement lorsque [S] >> [E]total et en tout début de réaction (t → 0).",
        "Ne correspond à aucune enzyme réelle ni médicament spécifique.",
      ],
      illustrationVsPrediction: "Modèle mathématique abstrait : illustre l'effet relatif de Km, Vmax et d'un inhibiteur compétitif sans prédire une cinétique in vivo.",
    },
    references: [
      { label: "Équation de Michaelis-Menten / Briggs-Haldane (biochimie générale)" },
    ],
  },
  {
    id: "membrane-osmosis",
    title: "Membrane plasmique & osmose (modèle van 't Hoff)",
    subtitle: "Pression osmotique idéale et variation relative du volume cellulaire selon le milieu.",
    category: "Membrane",
    disclosure: {
      phenomenon: "Flux net d'eau passif à travers une membrane semi-perméable idéale.",
      abstractionLevel: "L3 — Modèle thermodynamique simplifié (loi de van 't Hoff + relaxation exponentielle abstraite).",
      representedVariables: ["Osmolarité interne", "Osmolarité externe", "Température (K)", "Volume relatif V/V₀"],
      ignoredVariables: ["Pompes actives (Na⁺/K⁺-ATPase)", "Volume non osmotique et élasticité réelle de paroi/membrane", "Éclatement ou crénation irréversible réelle"],
      dataUsed: "Constante des gaz parfaits R = 8,31446 J·mol⁻¹·K⁻¹ (SI 2019).",
      validityLimits: [
        "Soluté idéal supposé strictement non perméant (coefficient de réflexion σ = 1).",
        "Variation de volume bornée numériquement (0,35 ≤ V/V₀ ≤ 2,2) — aucune lyse clinique modélisée.",
      ],
      illustrationVsPrediction: "Illustration qualitative et quantitative abstraite des milieux hypotonique, isotonique et hypertonique.",
    },
    references: [
      { label: "Loi de van 't Hoff (Π = c·R·T)" },
    ],
  },
  {
    id: "central-dogma",
    title: "Transcription ADN → ARNm & Code génétique",
    subtitle: "Lecture pédagogique d'une courte séquence ADN abstraite vers l'ARNm et la séquence peptidique.",
    category: "Génétique scolaire",
    disclosure: {
      phenomenon: "Complémentarité des bases (A/T/G/C → A/U/G/C) et traduction par codons triplets.",
      abstractionLevel: "L1 — Correspondance déterministe stricte via le code génétique standard (64 codons).",
      representedVariables: ["Brin codant ADN 5'→3'", "Brin matrice 3'→5'", "ARNm 5'→3'", "Suite d'acides aminés"],
      ignoredVariables: ["Promoteurs, terminateurs et épissage (introns/exons)", "Modifications post-traductionnelles et repliement 3D", "Organisme hôte"],
      dataUsed: "Table universelle du code génétique standard (NCBI transl_table=1).",
      validityLimits: [
        "Limité à 90 nucléotides strictement composés de A, T, G, C.",
        "N'évalue ni fonction biologique, ni structure 3D protéique, ni pathogénicité.",
      ],
      illustrationVsPrediction: "Exercice formel de correspondance génétique — aucune interprétation médicale ou biologique réelle.",
    },
    references: [
      { label: "NCBI Standard Genetic Code (transl_table=1)", url: "https://www.ncbi.nlm.nih.gov/Taxonomy/Utils/wprintgc.cgi" },
    ],
  },
  {
    id: "cellular-respiration",
    title: "Métabolisme énergétique scolaire (Respiration vs Fermentation)",
    subtitle: "Bilan stœchiométrique pédagogique comparé en équivalents ATP, NADH et CO₂ par mole de glucose.",
    category: "Métabolisme",
    disclosure: {
      phenomenon: "Catabolisme énergétique simplifié du glucose en voie aérobie vs fermentations.",
      abstractionLevel: "L1/L3 — Bilan stœchiométrique académique idéalisé (valeurs manuels standard).",
      representedVariables: ["Nombre d'équivalents molaires de glucose", "Voie (Aérobie / Lactique / Éthanolique)", "ATP net scolaire", "CO₂, NADH, O₂"],
      ignoredVariables: ["Flux enzymatiques et régulation allostérique (PFK, PDH)", "Rendement P/O variable selon navettes mitochondriales", "Compartimentation tissulaire"],
      dataUsed: "Bilans scolaires standard (ex. ~30–32 ATP nets par glucose en aérobie, 2 ATP en fermentation).",
      validityLimits: [
        "Rendement énergétique réel variable (~29 à 32 ATP selon les cellules eucaryotes et fuites de protons).",
        "Aucune application physiologique ou sportive individuelle.",
      ],
      illustrationVsPrediction: "Comparaison pédagogique de rendement stœchiométrique — pas une prédiction physiologique.",
    },
    references: [
      { label: "Bilans biochimiques standard de la glycolyse et du cycle de Krebs" },
    ],
  },
];

export function findBioScenario(id: BioScenarioId): BioScenarioSpec {
  return BIO_SCENARIOS.find((s) => s.id === id) ?? BIO_SCENARIOS[0]!;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

function runEnzymeKinetics(input: EnzymeKineticsInput): BioLabOutput {
  const { vMax, km, maxSubstrate, inhibitorRatio } = input.params;
  const spec = findBioScenario("enzyme-kinetics");
  const kmApp = km * (1 + inhibitorRatio);
  const steps = 20;
  const baseline: Array<{ x: number; y: number }> = [];
  const inhibited: Array<{ x: number; y: number }> = [];
  const rows: Array<Array<string | number>> = [];

  for (let i = 0; i <= steps; i++) {
    const s = r2((maxSubstrate * i) / steps);
    const v0 = r3((vMax * s) / (km + s));
    const vInh = r3((vMax * s) / (kmApp + s));
    baseline.push({ x: s, y: v0 });
    inhibited.push({ x: s, y: vInh });
    if (i % 2 === 0) {
      rows.push([s, v0, vInh]);
    }
  }

  const vAtMaxS = r3((vMax * maxSubstrate) / (km + maxSubstrate));
  const series: BioSeries[] = [{ name: "Sans inhibiteur v₀", color: "#35e0ff", points: baseline }];
  if (inhibitorRatio > 0) {
    series.push({ name: `Inhibiteur compétitif ([I]/Ki = ${inhibitorRatio})`, color: "#ffb454", points: inhibited });
  }

  return {
    scenarioId: "enzyme-kinetics",
    title: spec.title,
    summary: `Vmax = ${vMax} µmol·L⁻¹·s⁻¹ · Km = ${km} mmol·L⁻¹ · Km apparent = ${r2(kmApp)} mmol·L⁻¹.`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Vmax théorique", value: String(vMax), unit: "µmol·L⁻¹·s⁻¹", status: "computed" },
      { label: "Km (demi-saturation v = Vmax/2)", value: String(km), unit: "mmol·L⁻¹", status: "computed" },
      { label: "Km apparent (avec inhibiteur)", value: String(r2(kmApp)), unit: "mmol·L⁻¹", status: "computed" },
      { label: "Vitesse à [S]max (sans inhibiteur)", value: String(vAtMaxS), unit: "µmol·L⁻¹·s⁻¹", status: "computed" },
    ],
    chart: {
      title: "Courbe de saturation de Michaelis-Menten (modèle L3)",
      xLabel: "Concentration de substrat [S] (mmol/L)",
      yLabel: "Vitesse initiale v₀ (µmol/L/s)",
      series,
    },
    table: {
      headers: ["[S] (mmol/L)", "v₀ sans inhibiteur (µmol/L/s)", "v₀ inhibiteur compétitif (µmol/L/s)"],
      rows,
    },
    explanation: [
      "Pour [S] << Km, la vitesse croît quasi linéairement avec [S] (ordre 1 apparent).",
      "Lorsque [S] = Km, la vitesse atteint exactement Vmax / 2.",
      inhibitorRatio > 0
        ? `Un inhibiteur compétitif élève Km apparent à ${r2(kmApp)} mmol/L sans modifier Vmax à saturation.`
        : "Sans inhibiteur ([I]/Ki = 0), la courbe de référence seule est tracée.",
    ],
  };
}

function runMembraneOsmosis(input: MembraneOsmosisInput): BioLabOutput {
  const { internalOsmolarity_mOsm, externalOsmolarity_mOsm, temperature_C } = input.params;
  const spec = findBioScenario("membrane-osmosis");
  const tempK = temperature_C + 273.15;
  // 1 mOsm/L = 1 mol/m³ ; Π (kPa) = c (mol/m³) * R * T / 1000
  const piIntKpa = r2((internalOsmolarity_mOsm * GAS_CONSTANT_R * tempK) / 1000);
  const piExtKpa = r2((externalOsmolarity_mOsm * GAS_CONSTANT_R * tempK) / 1000);
  const deltaPi = r2(piIntKpa - piExtKpa);

  const ratio = internalOsmolarity_mOsm / externalOsmolarity_mOsm;
  const clampedEqVolume = r3(Math.max(0.35, Math.min(2.2, ratio)));
  const milieu =
    Math.abs(externalOsmolarity_mOsm - internalOsmolarity_mOsm) <= 5
      ? "Isotonique (équilibre approximatif)"
      : externalOsmolarity_mOsm < internalOsmolarity_mOsm
        ? "Hypotonique (flux net d'eau entrant)"
        : "Hypertonique (flux net d'eau sortant)";

  const points: Array<{ x: number; y: number }> = [];
  const rows: Array<Array<string | number>> = [];
  const tau = 15; // constante de temps pédagogique arbitraire (s)
  for (let t = 0; t <= 60; t += 5) {
    const vRel = r3(clampedEqVolume + (1 - clampedEqVolume) * Math.exp(-t / tau));
    points.push({ x: t, y: vRel });
    rows.push([t, vRel, r2(vRel * 100)]);
  }

  return {
    scenarioId: "membrane-osmosis",
    title: spec.title,
    summary: `${milieu} — ΔΠ = ${deltaPi} kPa à ${r2(tempK)} K · Volume relatif borné Veq/V₀ ≈ ${clampedEqVolume}.`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Classe de milieu", value: milieu, status: "computed" },
      { label: "Pression osmotique interne (Πint)", value: String(piIntKpa), unit: "kPa", status: "computed" },
      { label: "Pression osmotique externe (Πext)", value: String(piExtKpa), unit: "kPa", status: "computed" },
      { label: "Volume relatif à l'équilibre (Veq / V₀)", value: String(clampedEqVolume), unit: "sans unité", status: "computed" },
    ],
    chart: {
      title: "Relaxation schématique du volume cellulaire relatif V(t)/V₀",
      xLabel: "Temps modèle abstrait (s)",
      yLabel: "Volume relatif V / V₀",
      series: [{ name: "Volume relatif V(t)/V₀", color: "#4de39c", points }],
    },
    table: {
      headers: ["Temps modèle (s)", "Volume relatif V/V₀", "Pourcentage (% V₀)"],
      rows,
    },
    explanation: [
      "En milieu hypotonique (C_ext < C_int), l'eau diffuse net vers l'intérieur jusqu'à égalisation osmotique idéale.",
      "En milieu hypertonique (C_ext > C_int), l'eau quitte la cellule schématique (plasmolyse / contraction).",
      "Le modèle borne Veq/V₀ dans [0,35 ; 2,20] et n'évalue pas la rupture mécanique membranaire réelle.",
    ],
  };
}

function runCentralDogma(input: CentralDogmaInput): BioLabOutput {
  const spec = findBioScenario("central-dogma");
  const cleanDna = input.params.codingDna.toUpperCase().replace(/[^ATGC]/g, "");
  const complementMap: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
  const templateDna3to5 = cleanDna
    .split("")
    .map((b) => complementMap[b] ?? "N")
    .join("");
  const mrna5to3 = cleanDna.replace(/T/g, "U");

  const codons: string[] = [];
  const aminoAcids3: string[] = [];
  let aminoAcids1 = "";
  let stoppedEarly = false;
  const rows: Array<Array<string | number>> = [];

  for (let i = 0; i + 2 < mrna5to3.length; i += 3) {
    const codon = mrna5to3.slice(i, i + 3);
    const entry = GENETIC_CODE[codon] ?? { aa3: "?", aa1: "?" };
    codons.push(codon);
    aminoAcids3.push(entry.aa3);
    aminoAcids1 += entry.aa1;
    rows.push([codons.length, cleanDna.slice(i, i + 3), codon, entry.aa3, entry.aa1]);
    if (entry.aa3 === "STOP") {
      stoppedEarly = i + 3 < mrna5to3.length;
      break;
    }
  }

  const gcCount = cleanDna.split("").filter((b) => b === "G" || b === "C").length;
  const gcPercent = r2((gcCount / cleanDna.length) * 100);
  const remainder = cleanDna.length % 3;

  return {
    scenarioId: "central-dogma",
    title: spec.title,
    summary: `${cleanDna.length} nt (${gcPercent} % GC) → ${codons.length} codons lus → peptide : ${aminoAcids3.join("-")}.`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Longueur ADN codant", value: String(cleanDna.length), unit: "nt", status: "computed" },
      { label: "Taux de GC", value: String(gcPercent), unit: "%", status: "computed" },
      { label: "Codons traduits", value: String(codons.length), status: "computed" },
      { label: "Séquence 1 lettre", value: aminoAcids1 || "—", status: "computed" },
    ],
    table: {
      headers: ["Position", "Triplet ADN (5'→3')", "Codon ARNm", "Acide aminé (3 l.)", "Code 1 l."],
      rows,
    },
    dogmaDetails: {
      codingDna5to3: cleanDna,
      templateDna3to5,
      mrna5to3,
      gcPercent,
      codons,
      aminoAcids3,
      aminoAcids1,
      stoppedEarly,
    },
    explanation: [
      "Le brin codant 5'→3' possède la même séquence que l'ARNm transcrit en remplaçant la thymine (T) par l'uracile (U).",
      "La lecture s'arrête dès la rencontre d'un codon STOP (UAA, UAG ou UGA).",
      remainder > 0
        ? `Les ${remainder} nucléotide(s) en fin de brin ne forment pas un codon complet et sont ignorés.`
        : "La séquence est un multiple exact de 3 nucléotides.",
    ],
  };
}

function runCellularRespiration(input: CellularRespirationInput): BioLabOutput {
  const { glucoseMoles, pathwayMode } = input.params;
  const spec = findBioScenario("cellular-respiration");

  if (pathwayMode === 0) {
    const atpMin = r2(30 * glucoseMoles);
    const atpMax = r2(32 * glucoseMoles);
    const co2 = r2(6 * glucoseMoles);
    const o2 = r2(6 * glucoseMoles);
    const nadh = r2(10 * glucoseMoles);
    const fadh2 = r2(2 * glucoseMoles);
    return {
      scenarioId: "cellular-respiration",
      title: spec.title,
      summary: `Respiration aérobie (${glucoseMoles} mol glucose) : ${atpMin}–${atpMax} mol ATP net · ${co2} mol CO₂ · ${o2} mol O₂.`,
      disclosure: spec.disclosure,
      metrics: [
        { label: "ATP net théorique (fourchette moderne)", value: `${atpMin}–${atpMax}`, unit: "mol", status: "computed" },
        { label: "O₂ théorique consommé", value: String(o2), unit: "mol", status: "computed" },
        { label: "CO₂ théorique libéré", value: String(co2), unit: "mol", status: "computed" },
        { label: "Coenzymes réduits (NADH + FADH₂)", value: `${nadh} + ${fadh2}`, unit: "mol", status: "computed" },
      ],
      table: {
        headers: ["Étape scolaire", "ATP net direct (mol)", "NADH (mol)", "FADH₂ (mol)", "CO₂ (mol)"],
        rows: [
          ["Glycolyse (cytosol)", r2(2 * glucoseMoles), r2(2 * glucoseMoles), 0, 0],
          ["Oxydation du pyruvate", 0, r2(2 * glucoseMoles), 0, r2(2 * glucoseMoles)],
          ["Cycle de Krebs (matrice)", r2(2 * glucoseMoles), r2(6 * glucoseMoles), r2(2 * glucoseMoles), r2(4 * glucoseMoles)],
          ["Chaîne respiratoire (approx.)", r2(26 * glucoseMoles), 0, 0, 0],
        ],
      },
      explanation: [
        "La fourchette 30–32 ATP par glucose (vs ancien chiffre scolaire 36–38) reflète les valeurs biochimiques modernes (~2,5 ATP/NADH et ~1,5 ATP/FADH₂).",
        "Bilan global idéal : C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O.",
      ],
    };
  }

  if (pathwayMode === 1) {
    const atp = r2(2 * glucoseMoles);
    const lactate = r2(2 * glucoseMoles);
    return {
      scenarioId: "cellular-respiration",
      title: spec.title,
      summary: `Fermentation lactique abstraite (${glucoseMoles} mol glucose) : ${atp} mol ATP net · ${lactate} mol lactate · 0 CO₂.`,
      disclosure: spec.disclosure,
      metrics: [
        { label: "ATP net théorique", value: String(atp), unit: "mol", status: "computed" },
        { label: "Lactate théorique formé", value: String(lactate), unit: "mol", status: "computed" },
        { label: "CO₂ libéré", value: "0", unit: "mol", status: "computed" },
        { label: "O₂ requis", value: "0", unit: "mol", status: "computed" },
      ],
      table: {
        headers: ["Étape", "ATP net (mol)", "Lactate (mol)", "CO₂ (mol)", "Bilan NAD⁺"],
        rows: [
          ["Glycolyse", atp, 0, 0, "2 NADH produits"],
          ["Réduction du pyruvate", 0, lactate, 0, "2 NAD⁺ régénérés"],
        ],
      },
      explanation: [
        "En absence d'oxygène, la réduction du pyruvate en lactate permet de régénérer le NAD⁺ nécessaire à la poursuite de la glycolyse.",
      ],
    };
  }

  const atp = r2(2 * glucoseMoles);
  const eth = r2(2 * glucoseMoles);
  const co2 = r2(2 * glucoseMoles);
  return {
    scenarioId: "cellular-respiration",
    title: spec.title,
    summary: `Fermentation alcoolique abstraite (${glucoseMoles} mol glucose) : ${atp} mol ATP net · ${co2} mol CO₂.`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "ATP net théorique", value: String(atp), unit: "mol", status: "computed" },
      { label: "CO₂ théorique libéré", value: String(co2), unit: "mol", status: "computed" },
      { label: "Équivalent éthanol (bilan)", value: String(eth), unit: "mol", status: "computed" },
      { label: "O₂ requis", value: "0", unit: "mol", status: "computed" },
    ],
    table: {
      headers: ["Étape", "ATP net (mol)", "CO₂ (mol)", "Éthanol (mol)"],
      rows: [
        ["Glycolyse", atp, 0, 0],
        ["Décarboxylation & réduction", 0, co2, eth],
      ],
    },
    explanation: [
      "Bilan théorique abstrait uniquement : aucune consigne fermentaire ni de production n'est fournie.",
    ],
  };
}

export function validateBioLabInput(raw: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!raw || typeof raw !== "object") {
    return { valid: false, issues: [{ code: "INVALID_INPUT", message: "Entrée attendue sous forme d'objet.", severity: "error" }] };
  }
  const inp = raw as Partial<BioLabInput>;
  if (!inp.scenarioId || !["enzyme-kinetics", "membrane-osmosis", "central-dogma", "cellular-respiration"].includes(inp.scenarioId)) {
    issues.push({ code: "INVALID_SCENARIO", message: "Scénario BioLab inconnu.", path: "scenarioId", severity: "error" });
    return { valid: false, issues };
  }
  if (!inp.params || typeof inp.params !== "object") {
    issues.push({ code: "MISSING_PARAMS", message: "Paramètres manquants.", path: "params", severity: "error" });
    return { valid: false, issues };
  }

  if (inp.scenarioId === "enzyme-kinetics") {
    const p = inp.params as Partial<EnzymeKineticsInput["params"]>;
    if (typeof p.vMax !== "number" || p.vMax < 0.1 || p.vMax > 200) issues.push({ code: "RANGE_VMAX", message: "Vmax doit être entre 0,1 et 200.", path: "params.vMax", severity: "error" });
    if (typeof p.km !== "number" || p.km < 0.05 || p.km > 100) issues.push({ code: "RANGE_KM", message: "Km doit être entre 0,05 et 100.", path: "params.km", severity: "error" });
    if (typeof p.maxSubstrate !== "number" || p.maxSubstrate < 0.5 || p.maxSubstrate > 500) issues.push({ code: "RANGE_S", message: "[S]max doit être entre 0,5 et 500.", path: "params.maxSubstrate", severity: "error" });
    if (typeof p.inhibitorRatio !== "number" || p.inhibitorRatio < 0 || p.inhibitorRatio > 5) issues.push({ code: "RANGE_I", message: "[I]/Ki doit être entre 0 et 5.", path: "params.inhibitorRatio", severity: "error" });
  } else if (inp.scenarioId === "membrane-osmosis") {
    const p = inp.params as Partial<MembraneOsmosisInput["params"]>;
    if (typeof p.internalOsmolarity_mOsm !== "number" || p.internalOsmolarity_mOsm < 100 || p.internalOsmolarity_mOsm > 600) {
      issues.push({ code: "RANGE_OSM_INT", message: "Osmolarité interne doit être entre 100 et 600 mOsm/L.", severity: "error" });
    }
    if (typeof p.externalOsmolarity_mOsm !== "number" || p.externalOsmolarity_mOsm < 50 || p.externalOsmolarity_mOsm > 800) {
      issues.push({ code: "RANGE_OSM_EXT", message: "Osmolarité externe doit être entre 50 et 800 mOsm/L.", severity: "error" });
    }
    if (typeof p.temperature_C !== "number" || p.temperature_C < 5 || p.temperature_C > 45) {
      issues.push({ code: "RANGE_TEMP", message: "Température doit être entre 5 et 45 °C.", severity: "error" });
    }
  } else if (inp.scenarioId === "central-dogma") {
    const p = inp.params as Partial<CentralDogmaInput["params"]>;
    if (typeof p.label === "string") {
      const safety = checkBioLabSafety(p.label);
      if (!safety.safe) {
        issues.push({ code: "SAFETY_BLOCKED", message: safety.reason ?? "Contenu bloqué par sécurité.", path: "params.label", severity: "error" });
      }
    }
    const rawDna = typeof p.codingDna === "string" ? p.codingDna.trim() : "";
    if (!rawDna) {
      issues.push({ code: "EMPTY_DNA", message: "Séquence ADN codante requise.", path: "params.codingDna", severity: "error" });
    } else if (/[^ATGCatgc\s]/.test(rawDna)) {
      issues.push({ code: "INVALID_BASES", message: "Seules les lettres A, T, G, C sont acceptées.", path: "params.codingDna", severity: "error" });
    } else {
      const len = rawDna.replace(/\s+/g, "").length;
      if (len < 3 || len > 90) {
        issues.push({ code: "DNA_LENGTH", message: "La séquence doit contenir entre 3 et 90 nucléotides.", path: "params.codingDna", severity: "error" });
      }
    }
  } else if (inp.scenarioId === "cellular-respiration") {
    const p = inp.params as Partial<CellularRespirationInput["params"]>;
    if (typeof p.glucoseMoles !== "number" || p.glucoseMoles < 0.5 || p.glucoseMoles > 20) {
      issues.push({ code: "RANGE_GLUCOSE", message: "La quantité théorique de glucose doit être entre 0,5 et 20 mol.", severity: "error" });
    }
    if (![0, 1, 2].includes(p.pathwayMode as number)) {
      issues.push({ code: "INVALID_PATHWAY", message: "Voie métabolique non reconnue (0, 1 ou 2).", severity: "error" });
    }
  }

  return { valid: issues.every((i) => i.severity !== "error"), issues };
}

export function runBioLabSync(input: BioLabInput): BioLabOutput {
  switch (input.scenarioId) {
    case "enzyme-kinetics":
      return runEnzymeKinetics(input);
    case "membrane-osmosis":
      return runMembraneOsmosis(input);
    case "central-dogma":
      return runCentralDogma(input);
    case "cellular-respiration":
      return runCellularRespiration(input);
  }
}

export function biolabToCsv(output: BioLabOutput): string {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const headerLine = output.table.headers.map(esc).join(",");
  const rowLines = output.table.rows.map((r) => r.map(esc).join(","));
  return [
    `# NEXUS LAB BioLab (modele educatif abstrait - biolab-simulator v${BIOLAB_ENGINE_VERSION})`,
    `# Scenario: ${output.title}`,
    `# Niveau: ${output.disclosure.abstractionLevel}`,
    headerLine,
    ...rowLines,
  ].join("\n") + "\n";
}

export function createBioLabEngine(): ScientificEngine<BioLabInput, BioLabOutput> {
  return {
    id: BIOLAB_ENGINE_ID,
    version: BIOLAB_ENGINE_VERSION,
    name: "Simulateur biochimique et cellulaire abstrait",
    modelLevel: "L3",
    capabilities: ["enzyme-kinetics-abstract", "membrane-osmosis-model", "central-dogma-code", "cellular-respiration-balance", "safety-guard"],
    async isAvailable() {
      return true;
    },
    validateInput: validateBioLabInput,
    async run(input: BioLabInput, context?: EngineContext): Promise<EngineResult<BioLabOutput>> {
      const started = Date.now();
      const spec = BIO_SCENARIOS.find((s) => s.id === (input as Partial<BioLabInput>)?.scenarioId);
      const meta = await startMetadata({
        engine: { id: BIOLAB_ENGINE_ID, version: BIOLAB_ENGINE_VERSION, modelLevel: "L3" },
        method: `biolab-${(input as Partial<BioLabInput>)?.scenarioId ?? "unknown"}`,
        input,
        units:
          input.scenarioId === "enzyme-kinetics"
            ? { vMax: "µmol/(L·s)", km: "mmol/L", maxSubstrate: "mmol/L" }
            : input.scenarioId === "membrane-osmosis"
              ? { osmolarity: "mOsm/L", pressure: "kPa", temperature: "°C" }
              : input.scenarioId === "cellular-respiration"
                ? { amount: "mol" }
                : { sequence: "nt" },
        assumptions: spec ? spec.disclosure.representedVariables : ["Modèle biologique éducatif abstrait."],
        limitations: spec
          ? [...spec.disclosure.validityLimits, spec.disclosure.illustrationVsPrediction]
          : ["Module strictement éducatif et non clinique."],
        warnings: [
          "Simulation purement pédagogique et abstraite : aucun diagnostic médical, aucune posologie, aucun protocole biologique.",
        ],
        now: context?.now,
      });

      if (context?.signal?.aborted) {
        return {
          ok: false,
          error: "Simulation BioLab annulée.",
          unsupported: false,
          metadata: finishMetadata(meta, "cancelled", started),
        };
      }

      const check = validateBioLabInput(input);
      if (!check.valid) {
        return {
          ok: false,
          error: check.issues.map((i) => i.message).join(" "),
          unsupported: false,
          metadata: finishMetadata(meta, "error", started),
        };
      }

      const value = runBioLabSync(input);
      return {
        ok: true,
        value,
        metadata: finishMetadata(meta, "completed", started),
      };
    },
  };
}
