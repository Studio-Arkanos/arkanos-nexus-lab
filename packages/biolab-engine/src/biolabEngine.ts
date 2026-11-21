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
import { checkBioLabLabelSafety } from "./safety";
import {
  actionPotentialScene,
  dialysisScene,
  dogmaScene,
  enzymeScene,
  membraneScene,
  metabolismScene,
  mitosisScene,
  photosynthesisScene,
} from "./scenes";
import type {
  ActionPotentialInput,
  BioLabInput,
  DialysisInput,
  MitosisInput,
  PhotosynthesisInput,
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
export const BIOLAB_ENGINE_VERSION = "1.1.0";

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
    badge: "pedagogicalModel",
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
    badge: "pedagogicalModel",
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
    badge: "pedagogicalModel",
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
    badge: "pedagogicalModel",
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

/** Scénarios ajoutés en 1.1.0 : photosynthèse, mitose, dialyse, potentiel d'action. */
export const BIO_SCENARIOS_EXTENDED: readonly BioScenarioSpec[] = [
  {
    id: "photosynthesis",
    title: "Photosynthèse (phase claire & cycle de Calvin)",
    subtitle: "Bilan scolaire 6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂, avec facteur limitant explicite (lumière, CO₂, température).",
    category: "Métabolisme",
    badge: "pedagogicalModel",
    disclosure: {
      phenomenon: "Conversion de l'énergie lumineuse en énergie chimique dans le chloroplaste.",
      abstractionLevel: "L1/L3 — Bilan stœchiométrique + réponse saturante pédagogique (loi du facteur limitant).",
      representedVariables: ["Éclairement relatif", "Disponibilité en CO₂", "Température (5–40 °C)", "Durée d'observation"],
      ignoredVariables: ["Photosystèmes I/II détaillés", "Photorespiration et fluorescence", "Rendement quantique réel et conductance stomatique"],
      dataUsed: "Bilans photosynthétiques scolaires (équation globale de la photosynthèse oxygénique).",
      validityLimits: [
        "Réponse produit de deux saturations (lumière, CO₂) et d'un facteur thermique en cloche : aucune constante mesurée.",
        "Aucune prédiction de rendement agricole ni de croissance réelle de plante.",
      ],
      illustrationVsPrediction: "Illustration du facteur limitant : le schéma et les valeurs changent avec les paramètres, sans valeur agronomique.",
    },
    references: [{ label: "Équation bilan de la photosynthèse oxygénique (biologie générale)" }],
  },
  {
    id: "mitosis",
    title: "Mitose & prolifération cellulaire (modèle 2ⁿ)",
    subtitle: "Progression prophase → métaphase → anaphase → télophase → cytodiérèse, avec compte de cellules en 2ⁿ.",
    category: "Génétique scolaire",
    badge: "pedagogicalModel",
    disclosure: {
      phenomenon: " Division cellulaire conservative : une cellule mère donne deux cellules filles génétiquement identiques (modèle).".trim(),
      abstractionLevel: "L0/L1 — Chronologie conceptuelle + croissance exponentielle discrète.",
      representedVariables: ["Nombre de cellules initiales", "Nombre de cycles", "Temps de doublement scolaire", "Phase du cycle"],
      ignoredVariables: ["Points de contrôle G1/S/G2/M", "Fuseau et kinétochores détaillés", "Méiose, anomalies chromosomiques, apoptose"],
      dataUsed: "Chronologie classique de la mitose (biologie cellulaire générale).",
      validityLimits: [
        "Les durées sont des valeurs scolaires : aucune mesure sur culture réelle, aucun protocole de culture.",
        "Le modèle suppose une division parfaite, sans mort cellulaire ni phase de latence.",
      ],
      illustrationVsPrediction: "Chronologie pédagogique : ne prédit ni croissance tumorale ni comportement cellulaire réel.",
    },
    references: [{ label: "Phases de la mitose (biologie cellulaire générale)" }],
  },
  {
    id: "dialysis",
    title: "Dialyse & diffusion à travers une membrane",
    subtitle: "Deux compartiments séparés par une membrane : rapprochement exponentiel des concentrations (modèle).",
    category: "Membrane",
    badge: "pedagogicalModel",
    disclosure: {
      phenomenon: "Diffusion passive d'un soluté le long de son gradient de concentration.",
      abstractionLevel: "L3 — Loi de Fick simplifiée à deux compartiments (relaxation exponentielle).",
      representedVariables: ["Concentration interne", "Concentration du bain", "Mode (diffusion, dialyse, filtration)", "Durée"],
      ignoredVariables: ["Débit de perfusion, pression hydrostatique", "Sélectivité membranaire réelle et colmatage", "Transport actif"],
      dataUsed: "Modèle à deux compartiments (premier ordre).",
      validityLimits: [
        "Aucune sélectivité par taille de molécule : le modèle ne distingue pas les solutés entre eux.",
        "Aucune application rénale, médicale ou thérapeutique ; aucun protocole de dialyse.",
      ],
      illustrationVsPrediction: "Illustration du gradient et de l'équilibre : jamais une prescription de dialyse.",
    },
    references: [{ label: "Loi de Fick et modèle à deux compartiments" }],
  },
  {
    id: "action-potential",
    title: "Potentiel d'action (seuil & dépolarisation)",
    subtitle: "Potentiel de repos −70 mV, seuil −55 mV, pic ≈ +30 mV : tout-ou-rien et période réfractaire schématiques.",
    category: "Membrane",
    badge: "pedagogicalModel",
    disclosure: {
      phenomenon: "Dépolarisation transitoire de la membrane d'une cellule excitable au-delà d'un seuil.",
      abstractionLevel: "L3 — Trace analytique de type Hodgkin-Huxley simplifiée (formes gaussiennes et exponentielle).",
      representedVariables: ["Intensité du stimulus", "Température (10–40 °C)", "Durée d'observation", "Potentiel de membrane (mV)"],
      ignoredVariables: ["Conductances Na⁺/K⁺ mesurées", "Propagation axonale et synapses", "Effets de médicaments ou d'anesthésiques"],
      dataUsed: "Valeurs scolaires de repos (−70 mV), seuil (−55 mV) et pic (+30 mV).",
      validityLimits: [
        "Aucune conductance ionique réelle, aucune cinétique de canal, aucune température physiologique imposée.",
        "Le modèle ne distingue pas types neuronaux ni pathologies.",
      ],
      illustrationVsPrediction: "Illustration du tout-ou-rien : aucune valeur diagnostique, pharmacologique ou clinique.",
    },
    references: [{ label: "Potentiel d'action — valeurs scolaires classiques" }],
  },
];

/** Catalogue complet (8 scénarios depuis 1.1.0). */
export const ALL_BIO_SCENARIOS: readonly BioScenarioSpec[] = [...BIO_SCENARIOS, ...BIO_SCENARIOS_EXTENDED];

export function findBioScenario(id: BioScenarioId): BioScenarioSpec {
  return ALL_BIO_SCENARIOS.find((s) => s.id === id) ?? ALL_BIO_SCENARIOS[0]!;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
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
    scene: enzymeScene({
      vMax,
      km,
      kmApp,
      inhibitorRatio,
      substrateAtMax: maxSubstrate,
      v0: vAtMaxS,
    }),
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
    scene: membraneScene({
      internal_mOsm: internalOsmolarity_mOsm,
      external_mOsm: externalOsmolarity_mOsm,
      equilibriumVolume: clampedEqVolume,
      volumeSeries: points,
      temperature_C: temperature_C,
    }),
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
    scene: dogmaScene({
      codingDna: cleanDna,
      templateDna: templateDna3to5,
      mrna: mrna5to3,
      codons,
      aminoAcids3,
      gcPercent,
    }),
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
      scene: metabolismScene({
        pathway: 0,
        glucoseMoles,
        atpMin,
        atpMax,
        co2,
        o2,
      }),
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
      scene: metabolismScene({ pathway: 1, glucoseMoles, atpMin: atp, atpMax: atp, co2: 0, o2: 0, lactate }),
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
    scene: metabolismScene({ pathway: 2, glucoseMoles, atpMin: atp, atpMax: atp, co2, o2: 0, ethanol: eth }),
  };
}


/* ------------------------------------------------------------------ */
/* 5. Photosynthèse (1.1.0)                                            */
/* ------------------------------------------------------------------ */

function runPhotosynthesis(input: PhotosynthesisInput): BioLabOutput {
  const spec = findBioScenario("photosynthesis");
  const { lightIntensity, co2Availability, temperature_C, durationMin } = input.params;
  const light = clamp01(lightIntensity);
  const co2 = clamp01(co2Availability);

  // Facteur thermique en cloche : optimum pédagogique à 25 °C, chute aux extrêmes.
  const thermal =
    temperature_C <= 25 ? 0.35 + 0.65 * ((temperature_C - 5) / 20) : 1 - 0.55 * ((temperature_C - 25) / 15);
  const thermalFactor = clampRange(thermal, 0.1, 1);

  // Michaélis pédagogiques : saturation de la lumière (K = 0,35) et du CO₂ (K = 0,4).
  const lightFactor = light / (light + 0.35);
  const co2Factor = co2 / (co2 + 0.4);
  // Facteur limitant explicite : celui qui minimise la réponse relative.
  const candidates: Array<{ id: string; label: string; factor: number }> = [
    { id: "lumiere", label: "éclairement", factor: lightFactor },
    { id: "co2", label: "CO₂", factor: co2Factor },
    { id: "temperature", label: "température", factor: thermalFactor },
  ];
  const limiting = candidates.reduce((a, b) => (b.factor < a.factor ? b : a));

  const rate = lightFactor * co2Factor * thermalFactor;
  const maxRate = 1 / (1 + 0.35) / (1 + 0.4); // valeur à saturation complète, × 1 thermique
  const relativeRate = clampRange(rate / maxRate, 0, 1);

  const o2Produced = r2(6 * relativeRate * durationMin * 0.01);
  const glucoseProduced = r2(relativeRate * durationMin * 0.01);
  const atpUsed = r2(18 * relativeRate * durationMin * 0.01);
  const co2Fixed = r2(6 * relativeRate * durationMin * 0.01);

  const limitationFr = `Facteur limitant simulé : ${limiting.label} (indice ${r2(limiting.factor)} sur 1).`;
  const series: BioSeries[] = [
    {
      name: "Débit relatif de photosynthèse",
      color: "#4de39c",
      points: Array.from({ length: 21 }, (_, i) => {
        const l = i / 20;
        const f = (l / (l + 0.35)) * co2Factor * thermalFactor;
        return { x: r2(l), y: r3(clampRange(f / maxRate, 0, 1)) };
      }),
    },
  ];

  return {
    scenarioId: "photosynthesis",
    title: spec.title,
    summary: `Débit relatif ${Math.round(relativeRate * 100)} % · ${limitationFr} · ${glucoseProduced} mol de glucose et ${o2Produced} mol de O₂ (modèle, ${r2(durationMin)} min).`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Débit relatif de photosynthèse", value: String(Math.round(relativeRate * 100)), unit: "%", status: "computed" },
      { label: "O₂ produit (modèle)", value: String(o2Produced), unit: "mol", status: "computed" },
      { label: "CO₂ fixé (modèle)", value: String(co2Fixed), unit: "mol", status: "computed" },
      { label: "ATP/NADPH consommés (modèle)", value: String(atpUsed), unit: "mol équiv.", status: "computed" },
      { label: "Facteur thermique", value: String(r2(thermalFactor)), unit: "sur 1", status: "computed" },
    ],
    chart: {
      title: "Réponse au facteur lumineux (facteurs CO₂ et température fixés)",
      xLabel: "Éclairement relatif (0–1)",
      yLabel: "Débit relatif (0–1)",
      series,
    },
    table: {
      headers: ["Paramètre", "Valeur du modèle", "Effet sur le débit"],
      rows: [
        ["Éclairement relatif", r2(light), r2(lightFactor)],
        ["Disponibilité CO₂", r2(co2), r2(co2Factor)],
        ["Température (°C)", r2(temperature_C), r2(thermalFactor)],
        ["Durée d'observation (min)", r2(durationMin), "—"],
        ["Débit relatif global", r2(relativeRate), "—"],
      ],
    },
    explanation: [
      "La phase claire (thylakoïdes) produit ATP et NADPH à partir de la lumière et de l'eau ; le cycle de Calvin (stroma) fixe le CO₂.",
      limitationFr,
      "Loi du facteur limitant : augmenter un facteur non limitant ne change presque pas le débit ; le modèle le montre explicitement.",
      "Aucune valeur agronomique : ni rendement de culture, ni croissance réelle de plante.",
    ],
    scene: photosynthesisScene({
      light,
      co2,
      temperature_C,
      o2Produced,
      glucoseProduced,
      atpUsed,
      limitationFr,
    }),
  };
}

/* ------------------------------------------------------------------ */
/* 6. Mitose (1.1.0)                                                   */
/* ------------------------------------------------------------------ */

const MITOSIS_PHASES: Array<{ id: string; label: string; detail: string }> = [
  {
    id: "prophase",
    label: "Prophase",
    detail: "Les chromosomes se condensent, l'enveloppe nucléaire se désorganise (modèle conceptuel).",
  },
  {
    id: "metaphase",
    label: "Métaphase",
    detail: "Les chromosomes s'alignent sur la plaque équatoriale, attachés au fuseau.",
  },
  {
    id: "anaphase",
    label: "Anaphase",
    detail: "Les chromatides sœurs migrent vers les pôles opposés.",
  },
  {
    id: "telophase",
    label: "Télophase",
    detail: "Deux noyaux fils se reconstituent, les chromosomes se décondensent.",
  },
  {
    id: "cytocinese",
    label: "Cytodiérèse",
    detail: "Le cytoplasme se sépare : deux cellules filles génétiquement identiques (modèle).",
  },
];

function runMitosis(input: MitosisInput): BioLabOutput {
  const spec = findBioScenario("mitosis");
  const { initialCells, cycles, doublingTimeMin } = input.params;
  const finalCells = Math.round(initialCells * 2 ** cycles);
  const totalTimeMin = r2(cycles * doublingTimeMin);

  // Chronologie : chaque cycle occupe une tranche de temps, découpée en 5 phases.
  const phases = Array.from({ length: cycles }, (_, c) =>
    MITOSIS_PHASES.map((p, i) => ({
      ...p,
      cycle: c + 1,
      startMin: r2(c * doublingTimeMin + (i * doublingTimeMin) / 5),
      cells: c === 0 ? initialCells : Math.round(initialCells * 2 ** c),
      detail: `Cycle ${c + 1} — ${p.detail}`,
    })),
  ).flat();

  const growthSeries: BioSeries = {
    name: "Cellules décrites (2ⁿ)",
    color: "#9b7bff",
    points: Array.from({ length: cycles + 1 }, (_, c) => ({ x: c, y: initialCells * 2 ** c })),
  };

  return {
    scenarioId: "mitosis",
    title: spec.title,
    summary: `${initialCells} cellule(s) → ${finalCells} après ${cycles} cycle(s) de ${r2(doublingTimeMin)} min, soit ${totalTimeMin} min (modèle 2ⁿ, sans mort cellulaire).`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Cellules initiales", value: String(initialCells), status: "computed" },
      { label: "Cellules après division (modèle)", value: String(finalCells), status: "computed" },
      { label: "Durée totale du modèle", value: String(totalTimeMin), unit: "min", status: "computed" },
      { label: "Phases décrites", value: String(phases.length), status: "computed" },
    ],
    chart: {
      title: "Croissance discrète du nombre de cellules (2ⁿ)",
      xLabel: "Cycle de division",
      yLabel: "Cellules décrites",
      series: [growthSeries],
    },
    table: {
      headers: ["Cycle", "Phase", "Début modèle (min)", "Cellules décrites"],
      rows: phases.map((p) => [p.cycle, p.label, p.startMin, p.cells]),
    },
    explanation: [
      "Chaque cycle double le nombre de cellules décrites : c'est une croissance exponentielle discrète, pas une cinétique continue.",
      "La mitose est conservative : les deux cellules filles reçoivent le même jeu de chromosomes (modèle).",
      "Aucun protocole de culture, aucune condition de milieu, aucune durée mesurée sur organisme réel.",
    ],
    scene: mitosisScene({ phases, initialCells, cycles, finalCells }),
  };
}

/* ------------------------------------------------------------------ */
/* 7. Dialyse / diffusion (1.1.0)                                      */
/* ------------------------------------------------------------------ */

const DIALYSIS_MODE_LABELS: Record<DialysisInput["params"]["mode"], string> = {
  "diffusion-simple": "Diffusion simple (sans membrane sélective)",
  dialyse: "Dialyse (membrane semi-perméable)",
  filtration: "Filtration (gradient imposé, modèle)",
};

function runDialysis(input: DialysisInput): BioLabOutput {
  const spec = findBioScenario("dialysis");
  const { insideConcentration_mM, outsideConcentration_mM, mode, durationMin } = input.params;

  // Constante de transfert pédagogique selon le mode (min⁻¹).
  const k = mode === "diffusion-simple" ? 0.05 : mode === "dialyse" ? 0.09 : 0.14;
  // Conservation de la matière : volume identique de part et d'autre (modèle).
  const mean = (insideConcentration_mM + outsideConcentration_mM) / 2;
  const samples: Array<{ x: number; y: number; y2: number }> = [];
  for (let i = 0; i <= 12; i++) {
    const t = r2((durationMin * i) / 12);
    const inside = r2(mean + (insideConcentration_mM - mean) * Math.exp(-k * t));
    samples.push({ x: t, y: inside, y2: r2(2 * mean - inside) });
  }
  const finalInside = samples[samples.length - 1]!.y;
  const finalOutside = samples[samples.length - 1]!.y2;
  const gradient0 = r2(Math.abs(insideConcentration_mM - outsideConcentration_mM));
  const gradientEnd = r2(Math.abs(finalInside - finalOutside));

  const series: BioSeries[] = [
    { name: "Concentration interne", color: "#ffd166", points: samples.map((p) => ({ x: p.x, y: p.y })) },
    { name: "Concentration du bain", color: "#35e0ff", points: samples.map((p) => ({ x: p.x, y: p.y2 })) },
  ];

  return {
    scenarioId: "dialysis",
    title: spec.title,
    summary: `${DIALYSIS_MODE_LABELS[mode]} · gradient ${gradient0} → ${gradientEnd} mmol/L après ${r2(durationMin)} min (k = ${k} min⁻¹, modèle à deux compartiments).`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Mode de séparation", value: DIALYSIS_MODE_LABELS[mode], status: "computed" },
      { label: "Gradient initial", value: String(gradient0), unit: "mmol/L", status: "computed" },
      { label: "Gradient final", value: String(gradientEnd), unit: "mmol/L", status: "computed" },
      { label: "Concentration interne finale", value: String(finalInside), unit: "mmol/L", status: "computed" },
    ],
    chart: {
      title: "Rapprochement des concentrations (deux compartiments)",
      xLabel: "Temps modèle (min)",
      yLabel: "Concentration (mmol/L)",
      series,
    },
    table: {
      headers: ["Temps modèle (min)", "Interne (mmol/L)", "Bain (mmol/L)", "Gradient (mmol/L)"],
      rows: samples.map((p) => [p.x, p.y, p.y2, r2(Math.abs(p.y - p.y2))]),
    },
    explanation: [
      "Le soluté diffuse du compartiment le plus concentré vers le moins concentré, jusqu'à égalisation dans ce modèle.",
      "La membrane sélective n'est pas simulée molécule par molécule : le modèle ne distingue ni les tailles ni les charges.",
      "Aucune application rénale, médicale ou thérapeutique ; aucun protocole de dialyse n'est fourni.",
    ],
    scene: dialysisScene({
      inside_mM: insideConcentration_mM,
      outside_mM: outsideConcentration_mM,
      mode,
      modeLabel: DIALYSIS_MODE_LABELS[mode],
      series: samples,
      finalInside,
      finalOutside,
    }),
  };
}

/* ------------------------------------------------------------------ */
/* 8. Potentiel d'action (1.1.0)                                       */
/* ------------------------------------------------------------------ */

function runActionPotential(input: ActionPotentialInput): BioLabOutput {
  const spec = findBioScenario("action-potential");
  const { stimulus, temperature_C, durationMs } = input.params;
  const threshold = 0.35;
  const fired = stimulus >= threshold;
  // Loi d'Arrhenius simplifiée : la durée du pic diminue quand la température augmente.
  const speed = clampRange(Math.exp(0.035 * (temperature_C - 25)), 0.45, 1.9);
  const upMs = 1.4 / speed;
  const downMs = 2.6 / speed;
  const refractoryMs = 6 / speed;
  const peak_mV = 30;

  const trace: Array<{ x: number; y: number }> = [];
  const stepMs = durationMs > 30 ? 0.5 : 0.25;
  for (let t = 0; t <= durationMs + 1e-9; t += stepMs) {
    let mv = -70;
    if (fired && t <= refractoryMs) {
      if (t <= upMs) {
        mv = -70 + (peak_mV + 70) * (t / upMs);
      } else if (t <= upMs + downMs) {
        const k = (t - upMs) / downMs;
        mv = peak_mV - (peak_mV + 90) * k;
      } else {
        const k = (t - upMs - downMs) / Math.max(0.5, refractoryMs - upMs - downMs);
        mv = -90 + 20 * (1 - Math.exp(-3 * k));
      }
    } else if (!fired) {
      // Stimulus sous-liminaire : simple dépolarisation passive et retour au repos.
      mv = -70 + 8 * stimulus * Math.exp(-t / 3);
    } else {
      mv = -70 + 2 * Math.exp(-(t - refractoryMs) / 4);
    }
    trace.push({ x: r1(t), y: r1(mv) });
  }

  const peak = fired ? Math.max(...trace.map((p) => p.y)) : Math.max(...trace.map((p) => p.y));
  const series: BioSeries[] = [
    { name: "Potentiel de membrane", color: fired ? "#4de39c" : "#7fd4ff", points: trace },
    {
      name: "Seuil (−55 mV)",
      color: "#ffb454",
      points: [
        { x: 0, y: -55 },
        { x: r1(durationMs), y: -55 },
      ],
    },
  ];

  return {
    scenarioId: "action-potential",
    title: spec.title,
    summary: fired
      ? `Stimulus ${Math.round(stimulus * 100)} % ≥ seuil ${Math.round(threshold * 100)} % : potentiel d'action déclenché (pic modèle ${r1(peak)} mV, réfractaire ${r1(refractoryMs)} ms à ${r2(temperature_C)} °C).`
      : `Stimulus ${Math.round(stimulus * 100)} % < seuil : dépolarisation passive, retour au repos (−70 mV).`,
    disclosure: spec.disclosure,
    metrics: [
      { label: "Réponse", value: fired ? "Potentiel d'action" : "Sous-liminaire", status: "computed" },
      { label: "Seuil du modèle", value: String(Math.round(threshold * 100)), unit: "%", status: "computed" },
      { label: "Pic de membrane", value: fired ? String(r1(peak)) : "aucun", unit: "mV", status: "computed" },
      { label: "Période réfractaire (modèle)", value: String(r1(refractoryMs)), unit: "ms", status: "computed" },
    ],
    chart: {
      title: "Trace de potentiel de membrane (tout-ou-rien)",
      xLabel: "Temps (ms)",
      yLabel: "Potentiel (mV)",
      series,
    },
    table: {
      headers: ["Temps (ms)", "Potentiel (mV)"],
      rows: trace.filter((_, i) => i % 2 === 0).map((p) => [p.x, p.y]),
    },
    explanation: [
      "Le potentiel d'action suit la loi du tout-ou-rien : au-delà du seuil, l'amplitude ne dépend plus de l'intensité du stimulus.",
      "La température modifie la durée du pic dans le modèle (facteur exponentiel borné), sans prétendre reproduire une cinétique de canaux.",
      "Aucune application clinique, pharmacologique ou diagnostique ; aucune valeur normative.",
    ],
    scene: actionPotentialScene({
      stimulus,
      threshold,
      fired,
      temperature_C,
      trace,
      peak_mV: peak,
      refractoryMs,
    }),
  };
}

function clamp01(v: number): number {
  return clampRange(v, 0, 1);
}

function clampRange(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function validateBioLabInput(raw: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (!raw || typeof raw !== "object") {
    return { valid: false, issues: [{ code: "INVALID_INPUT", message: "Entrée attendue sous forme d'objet.", severity: "error" }] };
  }
  const inp = raw as Partial<BioLabInput>;
  if (!inp.scenarioId || !ALL_BIO_SCENARIOS.some((s) => s.id === inp.scenarioId)) {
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
      // `label` sert uniquement à nommer la simulation de l'utilisateur : on applique le garde-fou
      // de libellé, qui bloque les termes réellement interdits mais pas le vocabulaire biologique
      // neutre (« virus », « plasmide »), sinon un intitulé comme « comparaison virus / bactéries »
      // rendrait la simulation inutilisable.
      const safety = checkBioLabLabelSafety(p.label);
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
  } else if (inp.scenarioId === "photosynthesis") {
    const p = inp.params as Partial<PhotosynthesisInput["params"]>;
    if (typeof p.lightIntensity !== "number" || p.lightIntensity < 0 || p.lightIntensity > 1) {
      issues.push({ code: "RANGE_LIGHT", message: "L'éclairement relatif doit être entre 0 et 1.", path: "params.lightIntensity", severity: "error" });
    }
    if (typeof p.co2Availability !== "number" || p.co2Availability < 0 || p.co2Availability > 1) {
      issues.push({ code: "RANGE_CO2", message: "La disponibilité en CO₂ doit être entre 0 et 1.", path: "params.co2Availability", severity: "error" });
    }
    if (typeof p.temperature_C !== "number" || p.temperature_C < 5 || p.temperature_C > 40) {
      issues.push({ code: "RANGE_TEMP", message: "Température du modèle photosynthétique entre 5 et 40 °C.", path: "params.temperature_C", severity: "error" });
    }
    if (typeof p.durationMin !== "number" || p.durationMin < 1 || p.durationMin > 240) {
      issues.push({ code: "RANGE_DURATION", message: "Durée d'observation entre 1 et 240 min.", path: "params.durationMin", severity: "error" });
    }
  } else if (inp.scenarioId === "mitosis") {
    const p = inp.params as Partial<MitosisInput["params"]>;
    if (typeof p.initialCells !== "number" || !Number.isInteger(p.initialCells) || p.initialCells < 1 || p.initialCells > 100) {
      issues.push({ code: "RANGE_CELLS", message: "Le nombre de cellules initiales doit être un entier entre 1 et 100.", path: "params.initialCells", severity: "error" });
    }
    if (typeof p.cycles !== "number" || !Number.isInteger(p.cycles) || p.cycles < 1 || p.cycles > 6) {
      issues.push({ code: "RANGE_CYCLES", message: "Le nombre de cycles doit être un entier entre 1 et 6 (au-delà, le modèle perd sa lisibilité).", path: "params.cycles", severity: "error" });
    }
    if (typeof p.doublingTimeMin !== "number" || p.doublingTimeMin < 10 || p.doublingTimeMin > 1440) {
      issues.push({ code: "RANGE_DOUBLING", message: "Le temps de doublement doit être entre 10 et 1 440 min.", path: "params.doublingTimeMin", severity: "error" });
    }
  } else if (inp.scenarioId === "dialysis") {
    const p = inp.params as Partial<DialysisInput["params"]>;
    if (typeof p.insideConcentration_mM !== "number" || p.insideConcentration_mM < 0 || p.insideConcentration_mM > 1000) {
      issues.push({ code: "RANGE_CIN", message: "Concentration interne entre 0 et 1 000 mmol/L.", path: "params.insideConcentration_mM", severity: "error" });
    }
    if (typeof p.outsideConcentration_mM !== "number" || p.outsideConcentration_mM < 0 || p.outsideConcentration_mM > 1000) {
      issues.push({ code: "RANGE_COUT", message: "Concentration du bain entre 0 et 1 000 mmol/L.", path: "params.outsideConcentration_mM", severity: "error" });
    }
    const modes = ["diffusion-simple", "dialyse", "filtration"];
    if (typeof p.mode !== "string" || !modes.includes(p.mode)) {
      issues.push({ code: "INVALID_MODE", message: "Mode de séparation non reconnu.", path: "params.mode", severity: "error" });
    }
    if (typeof p.durationMin !== "number" || p.durationMin < 1 || p.durationMin > 360) {
      issues.push({ code: "RANGE_DURATION", message: "Durée d'observation entre 1 et 360 min.", path: "params.durationMin", severity: "error" });
    }
  } else if (inp.scenarioId === "action-potential") {
    const p = inp.params as Partial<ActionPotentialInput["params"]>;
    if (typeof p.stimulus !== "number" || p.stimulus < 0 || p.stimulus > 1) {
      issues.push({ code: "RANGE_STIMULUS", message: "L'intensité du stimulus doit être entre 0 et 1.", path: "params.stimulus", severity: "error" });
    }
    if (typeof p.temperature_C !== "number" || p.temperature_C < 5 || p.temperature_C > 45) {
      issues.push({ code: "RANGE_TEMP", message: "Température entre 5 et 45 °C.", path: "params.temperature_C", severity: "error" });
    }
    if (typeof p.durationMs !== "number" || p.durationMs < 2 || p.durationMs > 60) {
      issues.push({ code: "RANGE_DURATION", message: "Fenêtre d'observation entre 2 et 60 ms.", path: "params.durationMs", severity: "error" });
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
    case "photosynthesis":
      return runPhotosynthesis(input);
    case "mitosis":
      return runMitosis(input);
    case "dialysis":
      return runDialysis(input);
    case "action-potential":
      return runActionPotential(input);
    default: {
      const exhaustive: never = input;
      throw new Error(`Scénario BioLab non pris en charge : ${String((exhaustive as { scenarioId?: string }).scenarioId)}`);
    }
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
    capabilities: [
      "enzyme-kinetics-abstract",
      "membrane-osmosis-model",
      "central-dogma-code",
      "cellular-respiration-balance",
      "photosynthesis-limiting-factor",
      "mitosis-cell-count",
      "dialysis-two-compartment",
      "action-potential-threshold",
      "bio-scene-v2",
      "safety-guard",
    ],
    async isAvailable() {
      return true;
    },
    validateInput: validateBioLabInput,
    async run(input: BioLabInput, context?: EngineContext): Promise<EngineResult<BioLabOutput>> {
      const started = Date.now();
      const spec = ALL_BIO_SCENARIOS.find((s) => s.id === (input as Partial<BioLabInput>)?.scenarioId);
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
