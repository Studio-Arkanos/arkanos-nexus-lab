/**
 * Catalogue des espèces manipulables sur la paillasse virtuelle.
 *
 * Règles de conception :
 * - aucune substance dangereuse, explosive, toxique ou illicite n'est proposée ;
 * - toute valeur numérique est soit documentée (pKa, masses molaires du jeu d'éléments),
 *   soit explicitement présentée comme modèle pédagogique ;
 * - les étiquettes décrivent des solutions diluées de laboratoire scolaire, jamais un protocole.
 */
import type { LabExperimentDefinition, LabSpeciesSpec } from "./types";

export const WATER_ID = "eau";

export const SPECIES: readonly LabSpeciesSpec[] = [
  {
    id: "eau",
    formula: "H2O",
    labelFr: "Eau déminéralisée",
    role: "solvent",
    state: "liquid",
    molarMassGPerMol: 18.015,
    color: "#bde9ff",
    ions: [],
    status: "database",
    noteFr: "Solvant de référence ; pH neutre simulé à 7,0 (25 °C) en l'absence de soluté.",
    libraryRef: "eau",
  },
  {
    id: "chlorure-d-hydrogene",
    formula: "HCl",
    labelFr: "Solution d'acide chlorhydrique (0,1 mol/L)",
    pka: -6,
    pkaKind: "acid",
    role: "acid",
    state: "aqueous",
    molarMassGPerMol: 36.461,
    ions: [
      { symbol: "H3O+", charge: 1, count: 1 },
      { symbol: "Cl-", charge: -1, count: 1 },
    ],
    status: "database",
    noteFr: "Acide fort (dissociation totale supposée) : pKa conventionnel très négatif.",
    libraryRef: "chlorure-d-hydrogene",
  },
  {
    id: "acide-acetique",
    formula: "C2H4O2",
    labelFr: "Acide acétique (vinaigre dilué, 0,1 mol/L)",
    pka: 4.76,
    pkaKind: "acid",
    role: "acid",
    state: "aqueous",
    molarMassGPerMol: 60.052,
    ions: [
      { symbol: "CH3COO-", charge: -1, count: 1 },
      { symbol: "H3O+", charge: 1, count: 1 },
    ],
    status: "database",
    noteFr: "pKa = 4,76 à 25 °C (CRC Handbook). Acide faible : tampon avec son ion acétate.",
    libraryRef: "acide-acetique",
  },
  {
    id: "acide-citrique",
    formula: "C6H8O7",
    labelFr: "Acide citrique (0,1 mol/L)",
    pka: 3.13,
    pkaKind: "acid",
    role: "acid",
    state: "aqueous",
    molarMassGPerMol: 192.124,
    ions: [{ symbol: "Cit3-", charge: -1, count: 1 }],
    status: "database",
    noteFr: "Première acidité pKa₁ = 3,13 (25 °C) ; les deux autres (4,76 et 6,40) sont négligées par le modèle.",
    libraryRef: "acide-citrique",
  },
  {
    id: "acide-ascorbique",
    formula: "C6H8O6",
    labelFr: "Acide ascorbique (vitamine C, 0,1 mol/L)",
    pka: 4.17,
    pkaKind: "acid",
    role: "acid",
    state: "aqueous",
    molarMassGPerMol: 176.124,
    ions: [{ symbol: "Asc-", charge: -1, count: 1 }],
    status: "database",
    noteFr: "pKa₁ = 4,17 (25 °C) ; réducteur : une oxydation lente par O₂ est possible mais non modélisée.",
    libraryRef: "acide-ascorbique",
  },
  {
    id: "hydroxyde-de-sodium",
    formula: "NaOH",
    labelFr: "Solution d'hydroxyde de sodium (soude, 0,1 mol/L)",
    pka: 14,
    pkaKind: "base",
    role: "base",
    state: "aqueous",
    molarMassGPerMol: 39.997,
    ions: [
      { symbol: "Na+", charge: 1, count: 1 },
      { symbol: "HO-", charge: -1, count: 1 },
    ],
    status: "database",
    noteFr: "Base forte : pKa du couple H₂O/HO⁻ = 14,0 à 25 °C.",
  },
  {
    id: "ammoniac",
    formula: "H3N",
    labelFr: "Ammoniaque (0,1 mol/L)",
    pka: 9.25,
    pkaKind: "base",
    role: "base",
    state: "aqueous",
    molarMassGPerMol: 17.031,
    ions: [
      { symbol: "NH4+", charge: 1, count: 1 },
      { symbol: "HO-", charge: -1, count: 1 },
    ],
    status: "database",
    noteFr: "pKa du couple NH₄⁺/NH₃ = 9,25 à 25 °C : base faible, odeur piquante modélisée par une icône.",
    libraryRef: "ammoniac",
  },
  {
    id: "methylamine",
    formula: "CH5N",
    labelFr: "Méthylamine (0,1 mol/L)",
    pka: 10.66,
    pkaKind: "base",
    role: "base",
    state: "aqueous",
    molarMassGPerMol: 31.057,
    ions: [{ symbol: "CH3NH3+", charge: 1, count: 1 }],
    status: "database",
    noteFr: "Amine primaire modèle : pKa du conjugué = 10,66 (25 °C), base plus forte que l'ammoniac.",
  },
  {
    id: "chlorure-de-sodium",
    formula: "NaCl",
    labelFr: "Chlorure de sodium (sel de table)",
    role: "salt",
    state: "solid",
    molarMassGPerMol: 58.44,
    solubility: 35.9,
    ions: [
      { symbol: "Na+", charge: 1, count: 1 },
      { symbol: "Cl-", charge: -1, count: 1 },
    ],
    status: "database",
    noteFr: "Solubilité ≈ 35,9 g / 100 mL d'eau à 25 °C (CRC). Dissolution totale dans le modèle.",
    libraryRef: "chlorure-de-sodium",
  },
  {
    id: "nitrate-de-sodium",
    formula: "NaNO3",
    labelFr: "Nitrate de sodium",
    role: "salt",
    state: "solid",
    molarMassGPerMol: 84.995,
    solubility: 91.2,
    ions: [
      { symbol: "Na+", charge: 1, count: 1 },
      { symbol: "NO3-", charge: -1, count: 1 },
    ],
    status: "database",
    noteFr: "Solubilité ≈ 91 g / 100 mL à 25 °C : sel très soluble, bon exemple de conductivité ionique.",
  },
  {
    id: "carbonate-de-sodium",
    formula: "Na2CO3",
    labelFr: "Carbonate de sodium",
    role: "base",
    state: "solid",
    molarMassGPerMol: 105.99,
    pka: 10.33,
    pkaKind: "base",
    solubility: 21.5,
    ions: [
      { symbol: "Na+", charge: 1, count: 2 },
      { symbol: "CO3^2-", charge: -2, count: 1 },
    ],
    status: "database",
    noteFr: "pKa du couple HCO₃⁻/CO₃²⁻ = 10,33 : base faible ; avec un acide, dégagement simulé de CO₂.",
  },
  {
    id: "sulfate-de-cuivre",
    formula: "CuSO4",
    labelFr: "Sulfate de cuivre(II) (solution bleue)",
    role: "salt",
    state: "aqueous",
    molarMassGPerMol: 159.609,
    solubility: 22.0,
    color: "#3aa8ff",
    ions: [
      { symbol: "Cu2+", charge: 2, count: 1 },
      { symbol: "SO4^2-", charge: -2, count: 1 },
    ],
    status: "database",
    noteFr: "Ion Cu²⁺ hydraté bleu : permet de suivre une précipitation et une réaction d'oxydoréduction scolaires.",
  },
  {
    id: "chlorure-de-calcium",
    formula: "CaCl2",
    labelFr: "Chlorure de calcium",
    role: "salt",
    state: "solid",
    molarMassGPerMol: 110.98,
    solubility: 74.5,
    ions: [
      { symbol: "Ca2+", charge: 2, count: 1 },
      { symbol: "Cl-", charge: -1, count: 2 },
    ],
    status: "database",
    noteFr: "Sel très soluble ; utilisé dans le modèle pour une précipitation de carbonate de calcium.",
  },
  {
    id: "acetate-d-ethyle",
    formula: "C4H8O2",
    labelFr: "Acétate d'éthyle (ester formé)",
    role: "organic",
    state: "liquid",
    molarMassGPerMol: 88.106,
    ions: [],
    status: "database",
    noteFr: "Ester à odeur fruitée modèle, produit de l'estérification acide acétique + éthanol.",
  },
  {
    id: "ethanol",
    formula: "C2H6O",
    labelFr: "Éthanol (10 % volumique)",
    role: "solvent",
    state: "aqueous",
    molarMassGPerMol: 46.068,
    ions: [],
    status: "database",
    noteFr: "Alcool primaire modèle : réactif de l'estérification, solvant polaire.",
    libraryRef: "ethanol",
  },
  {
    id: "glycerol",
    formula: "C3H8O3",
    labelFr: "Glycérol",
    role: "organic",
    state: "liquid",
    molarMassGPerMol: 92.094,
    ions: [],
    status: "database",
    noteFr: "Triol visqueux : illustre la viscosité et la liaison hydrogène multiple.",
    libraryRef: "glycerol",
  },
  {
    id: "benzene",
    formula: "C6H6",
    labelFr: "Benzène (échantillon scellé, non manipulé)",
    role: "organic",
    state: "liquid",
    molarMassGPerMol: 78.114,
    ions: [],
    status: "database",
    noteFr: "Présent uniquement comme illustration de la famille aromatique : aucun versement n'est possible dans le modèle.",
    libraryRef: "benzene",
  },
  {
    id: "indicateur-helianthine",
    formula: "C14H14N3NaO3S",
    labelFr: "Hélianthine (indicateur)",
    role: "indicator",
    state: "aqueous",
    molarMassGPerMol: 327.33,
    color: "#ffb454",
    ions: [],
    status: "database",
    noteFr: "Zone de virage 3,1 – 4,4 (rouge → jaune orangé).",
  },
  {
    id: "indicateur-bbt",
    formula: "C27H28Br2O5S",
    labelFr: "Bleu de bromothymol (indicateur)",
    role: "indicator",
    state: "aqueous",
    molarMassGPerMol: 624.38,
    color: "#2f7bff",
    ions: [],
    status: "database",
    noteFr: "Zone de virage 6,0 – 7,6 (jaune → bleu).",
  },
  {
    id: "indicateur-phenolphtaleine",
    formula: "C20H14O4",
    labelFr: "Phénolphtaléine (indicateur)",
    role: "indicator",
    state: "aqueous",
    molarMassGPerMol: 318.32,
    color: "#ff5d9e",
    ions: [],
    status: "database",
    noteFr: "Zone de virage 8,2 – 10,0 (incolore → rose magenta).",
  },
  {
    id: "fer",
    formula: "Fe",
    labelFr: "Tournure de fer",
    role: "metal",
    state: "solid",
    molarMassGPerMol: 55.845,
    ions: [],
    status: "database",
    noteFr: "Métal réducteur : réduit les ions Cu²⁺ en cuivre métallique (réaction d'oxydoréduction scolaire).",
  },
  {
    id: "cuivre",
    formula: "Cu",
    labelFr: "Cuivre métallique formé",
    role: "metal",
    state: "solid",
    molarMassGPerMol: 63.546,
    ions: [],
    color: "#c8794a",
    status: "database",
    noteFr: "Produit solide rouge-orangé déposé sur le fer lors de la réduction des ions Cu²⁺.",
  },
];

export const SPECIES_BY_ID: ReadonlyMap<string, LabSpeciesSpec> = new Map(SPECIES.map((s) => [s.id, s]));

export function findSpecies(id: string): LabSpeciesSpec | null {
  return SPECIES_BY_ID.get(id) ?? null;
}

/** Espèces réellement versables dans un récipient (les produits et échantillons scellés sont exclus). */
export const POURABLE_SPECIES_IDS: readonly string[] = SPECIES.filter(
  (s) => s.id !== "acetate-d-ethyle" && s.id !== "cuivre" && s.id !== "benzene",
).map((s) => s.id);

export interface IndicatorDefinition {
  speciesId: string;
  labelFr: string;
  /** Bornes de la zone de virage (pH). */
  range: [number, number];
  acidColor: string;
  baseColor: string;
  /** Couleur de la forme intermédiaire (mélange). */
  midColor: string;
}

export const INDICATORS: readonly IndicatorDefinition[] = [
  {
    speciesId: "indicateur-helianthine",
    labelFr: "Hélianthine",
    range: [3.1, 4.4],
    acidColor: "#ff3b3b",
    midColor: "#ff8a3b",
    baseColor: "#ffd23b",
  },
  {
    speciesId: "indicateur-bbt",
    labelFr: "Bleu de bromothymol",
    range: [6.0, 7.6],
    acidColor: "#e8e34a",
    midColor: "#5ac078",
    baseColor: "#2f7bff",
  },
  {
    speciesId: "indicateur-phenolphtaleine",
    labelFr: "Phénolphtaléine",
    range: [8.2, 10.0],
    acidColor: "#d8f0ff",
    midColor: "#f4a3d0",
    baseColor: "#ff2f8f",
  },
];

export const LAB_EXPERIMENTS: readonly LabExperimentDefinition[] = [
  {
    id: "acide-base-indicateur",
    titleFr: "Acide + base + indicateur coloré",
    subtitleFr: "Suivre un virage coloré et relier couleur, pH et proportions versées.",
    objectivesFr: [
      "Identifier l'espèce limitante à partir des quantités de matière versées.",
      "Relier la couleur d'un indicateur à une zone de pH (Henderson-Hasselbalch).",
    ],
    speciesIds: ["acide-acetique", "hydroxyde-de-sodium", "indicateur-bbt", "indicateur-phenolphtaleine"],
    stepsFr: ["Verser 20 mL de solution à doser", "Ajouter 3 gouttes d'indicateur", "Verser la solution titrante mL par mL"],
    levelFr: "L1 — stoechiométrie exacte + modèle acido-basique simplifié",
  },
  {
    id: "titrage-soude",
    titleFr: "Titrage pH-métrique",
    subtitleFr: "Repérer l'équivalence par le saut de pH et comparer au calcul n(acide) = n(base).",
    objectivesFr: [
      "Construire la courbe pH = f(V) et localiser le saut de pH.",
      "Vérifier que V_eq · C_titrant = V_analyte · C_analyte.",
    ],
    speciesIds: ["chlorure-d-hydrogene", "acide-acetique", "hydroxyde-de-sodium"],
    stepsFr: ["Prélever un volume d'acide à la pipette", "Remplir la burette de soude", "Ajouter mL par mL en suivant le pH"],
    levelFr: "L1 — dosage acido-basique idéalisé (volumes additifs)",
  },
  {
    id: "precipitation",
    titleFr: "Réactions de précipitation",
    subtitleFr: "Former un solide insoluble, observer la couleur et la turbidité du mélange.",
    objectivesFr: [
      "Écrire l'équation de précipitation et vérifier la conservation des charges.",
      "Distinguer solution colorée, précipité et surnageant.",
    ],
    speciesIds: ["sulfate-de-cuivre", "hydroxyde-de-sodium", "chlorure-de-calcium", "carbonate-de-sodium"],
    stepsFr: ["Verser la solution contenant le cation", "Ajouter la solution précipitante", "Observer le précipité formé"],
    levelFr: "L1 — équilibres de précipitation traités comme complets",
  },
  {
    id: "esterification",
    titleFr: "Estérification (acide + alcool)",
    subtitleFr: "Former un ester à odeur fruitée ; comparer conversion réelle et rendement maximal.",
    objectivesFr: [
      "Écrire l'équation de l'estérification et repérer l'eau formée.",
      "Comprendre qu'un équilibre limite la conversion (pas 100 %).",
    ],
    speciesIds: ["acide-acetique", "ethanol", "acetate-d-ethyle"],
    stepsFr: ["Verser l'acide carboxylique", "Ajouter l'alcool en proportion choisie", "Chauffer modérément pour accélérer l'équilibre"],
    levelFr: "L1 — équilibre d'estérification (K ≈ 4 à 25 °C)",
  },
  {
    id: "dissolution-sels",
    titleFr: "Dissolution et conductivité",
    subtitleFr: "Dissoudre des solides ioniques et mesurer la conductivité liée aux ions libérés.",
    objectivesFr: [
      "Relier masse pesée, masse molaire et quantité de matière dissoute.",
      "Comparer conductivité et nombre d'ions libérés.",
    ],
    speciesIds: ["chlorure-de-sodium", "nitrate-de-sodium", "chlorure-de-calcium", "carbonate-de-sodium"],
    stepsFr: ["Peser une masse de solide", "Verser l'eau puis le solide", "Agiter jusqu'à dissolution"],
    levelFr: "L1 — dissociation totale supposée",
  },
  {
    id: "electrochimie-pile",
    titleFr: "Oxydoréduction & pile (schéma)",
    subtitleFr: "Comparer deux couples rédox et visualiser le transfert d'électrons.",
    objectivesFr: [
      "Identifier l'espèce oxydée et l'espèce réduite.",
      "Relier le sens spontané du transfert d'électrons aux potentiels standard.",
    ],
    speciesIds: ["sulfate-de-cuivre", "fer", "cuivre"],
    stepsFr: ["Verser la solution de Cu²⁺", "Ajouter la tournure de fer", "Observer le dépôt de cuivre"],
    levelFr: "L1 — potentiels standard indicatifs (Fe³⁺/Fe et Cu²⁺/Cu)",
  },
  {
    id: "test-organisme",
    titleFr: "Effet d'un échantillon sur un organisme modèle",
    subtitleFr: "Prélever une fraction du mélange et suivre un indicateur d'activité simulé.",
    objectivesFr: [
      "Relier pH, température et osmolarité du milieu à un indicateur d'activité.",
      "Interpréter une variation comme un modèle pédagogique, jamais comme une donnée de toxicité.",
    ],
    speciesIds: ["chlorure-de-sodium", "acide-acetique", "ethanol", "hydroxyde-de-sodium"],
    stepsFr: ["Préparer un mélange", "Prélever un échantillon à la pipette", "Placer l'organisme modèle et lire l'indicateur"],
    levelFr: "L0/L1 — modèle pédagogique à réponse monotone (aucune donnée toxicologique)",
  },
];

export function findExperiment(id: string): LabExperimentDefinition | null {
  return LAB_EXPERIMENTS.find((e) => e.id === id) ?? null;
}

/** Zones de virage des indicateurs, indexées par identifiant d'espèce. */
export const INDICATOR_BY_SPECIES: ReadonlyMap<string, IndicatorDefinition> = new Map(
  INDICATORS.map((i) => [i.speciesId, i]),
);
