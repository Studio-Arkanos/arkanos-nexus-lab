/**
 * @nexus-lab/wetlab-engine — types du laboratoire de chimie virtuel.
 *
 * Principe : un « banc humide » entièrement simulé. Aucune consigne opératoire réelle,
 * aucune donnée de toxicité, aucune substance dangereuse n'est manipulable. Chaque grandeur
 * affichée porte un statut de provenance explicite (`database`, `computed`, `illustrative`).
 */
import type { PropertyStatus } from "@nexus-lab/domain";

/* ------------------------------------------------------------------ */
/* Verrerie et paillasse                                              */
/* ------------------------------------------------------------------ */

export type VesselId = "becher" | "erlenmeyer" | "tube" | "fiole" | "cristallisoir";

export type LabToolId =
  | "pipette"
  | "burette"
  | "thermometre"
  | "phmetre"
  | "conductimetre"
  | "agitateur"
  | "brulant";

export interface VesselSpec {
  id: VesselId;
  labelFr: string;
  /** Contenance maximale (mL). */
  capacityMl: number;
  /** Forme de tracé utilisée par le rendu SVG animé. */
  shape: "beaker" | "erlenmeyer" | "tube" | "flask" | "dish";
  /** Fiche pédagogique affichée dans le panneau « verrerie ». */
  usageFr: string;
  /** Précision de lecture (mL) — sert au calcul d'incertitude pédagogique. */
  graduationMl: number;
}

export const VESSELS: readonly VesselSpec[] = [
  {
    id: "becher",
    labelFr: "Bécher",
    capacityMl: 250,
    shape: "beaker",
    usageFr: "Contenant polyvalent pour dissoudre, mélanger et chauffer (graduation approximative).",
    graduationMl: 10,
  },
  {
    id: "erlenmeyer",
    labelFr: "Erlenmeyer",
    capacityMl: 250,
    shape: "erlenmeyer",
    usageFr: "Forme conique adaptée à l'agitation et aux titrages : le mélange reste au fond.",
    graduationMl: 5,
  },
  {
    id: "tube",
    labelFr: "Tube à essai",
    capacityMl: 20,
    shape: "tube",
    usageFr: "Petit volume de test rapide, notamment pour les indicateurs colorés.",
    graduationMl: 1,
  },
  {
    id: "fiole",
    labelFr: "Fiole jaugée",
    capacityMl: 100,
    shape: "flask",
    usageFr: "Volume unique très précis ; sert de référence pour préparer une solution.",
    graduationMl: 0.1,
  },
  {
    id: "cristallisoir",
    labelFr: "Cristallisoir",
    capacityMl: 500,
    shape: "dish",
    usageFr: "Large récipient plat pour bains, observations de surface et cristallisation lente.",
    graduationMl: 50,
  },
];

export interface LabToolSpec {
  id: LabToolId;
  labelFr: string;
  /** Nom d'icône (résolu côté interface : drop, beaker, gauge, wave, flame, refresh, ruler). */
  icon: "drop" | "beaker" | "gauge" | "wave" | "flame" | "refresh" | "ruler";
  usageFr: string;
  /** Grandeur mesurée, en français (affichée dans les métriques). */
  unit: string;
}

export const LAB_TOOLS: readonly LabToolSpec[] = [
  {
    id: "pipette",
    labelFr: "Pipette graduée",
    icon: "drop",
    usageFr: "Prélève un volume précis (1 à 25 mL) d'une espèce déjà présente dans un récipient.",
    unit: "mL",
  },
  {
    id: "burette",
    labelFr: "Burette graduée",
    icon: "beaker",
    usageFr: "Ajoute un volume goutte à goutte pour suivre un titrage et repérer l'équivalence.",
    unit: "mL",
  },
  {
    id: "thermometre",
    labelFr: "Thermomètre",
    icon: "gauge",
    usageFr: "Mesure la température simulée du mélange après réaction.",
    unit: "°C",
  },
  {
    id: "phmetre",
    labelFr: "pH-mètre",
    icon: "ruler",
    usageFr: "Mesure le pH aqueux (25 °C) du mélange, calculé à partir des moles d'ions H₃O⁺/HO⁻.",
    unit: "pH",
  },
  {
    id: "conductimetre",
    labelFr: "Conductimètre",
    icon: "wave",
    usageFr: "Mesure la conductivité électrique indicative liée aux ions dissous.",
    unit: "mS/cm",
  },
  {
    id: "agitateur",
    labelFr: "Agitateur magnétique",
    icon: "refresh",
    usageFr: "Homogénéise le mélange : la réaction atteint la conversion maximale prévue par le modèle.",
    unit: "%",
  },
  {
    id: "brulant",
    labelFr: "Plaque chauffante (simulée)",
    icon: "flame",
    usageFr: "Chauffe virtuellement le mélange ; accélère la cinétique sans ajouter de matière.",
    unit: "°C",
  },
];

/* ------------------------------------------------------------------ */
/* Espèces chimiques et familles de molécules                         */
/* ------------------------------------------------------------------ */

/** Rôle qualitatif d'une espèce dans la chimie du modèle (jamais une donnée de toxicité). */
export type SpeciesRole = "acid" | "base" | "salt" | "solvent" | "indicator" | "organic" | "gas" | "metal";

export interface LabSpeciesSpec {
  id: string;
  formula: string;
  labelFr: string;
  /** Force acido-basique utilisée par le modèle (pKa en solution aqueuse, 25 °C). */
  pka?: number;
  /** Nature de l'espèce considérée (acide = pKa ; base = pKa du couple conjugué). */
  pkaKind?: "acid" | "base";
  role: SpeciesRole;
  /** État standard à 25 °C (affiché et utilisé par les animations). */
  state: "solid" | "liquid" | "aqueous" | "gas";
  /** Masse molaire en g/mol (issue du jeu de données éléments embarqué). */
  molarMassGPerMol?: number;
  /** Couleur intrinsèque de la solution (indicateurs, ions colorés). */
  color?: string;
  /** Ion porteur principal (conductivité indicative) avec sa charge et sa mobilité relative. */
  ions?: Array<{ symbol: string; charge: number; count: number }>;
  /** Solubilité indicative à 25 °C (g pour 100 mL) quand elle est documentée. */
  solubility?: number;
  /** Statut de provenance affiché dans l'interface. */
  status: PropertyStatus;
  /** Remarque pédagogique (source, conventions, limites). */
  noteFr: string;
  /** Espèce de référence sourcée disponible dans la bibliothèque embarquée. */
  libraryRef?: string;
}

export interface MoleculeFamilySpec {
  id: string;
  nameFr: string;
  descriptionFr: string;
  /** Groupes fonctionnels caractéristiques, en notation pédagogique (R–OH, –COOH…). */
  functionalGroups: string[];
  /** Espèces du laboratoire appartenant à la famille. */
  memberSpeciesIds: string[];
  /** Squelette de dessin 2D montré par l'animation de schéma. */
  schematic: "alcohol" | "acid" | "ester" | "amine" | "aromatic" | "sugar" | "polymer" | "ion";
  color: string;
}

export const MOLECULE_FAMILIES: readonly MoleculeFamilySpec[] = [
  {
    id: "acides-carboxyliques",
    nameFr: "Acides carboxyliques",
    descriptionFr:
      "Groupe –COOH : caractère acide faible (pKa ≈ 4–5), réactivité d'esterification avec un alcool et hydrolyse de l'ester.",
    functionalGroups: ["–COOH", "R–C(=O)OH"],
    memberSpeciesIds: ["acide-acetique", "acide-citrique", "acide-ascorbique"],
    schematic: "acid",
    color: "#ffb454",
  },
  {
    id: "alcools",
    nameFr: "Alcools",
    descriptionFr:
      "Groupe –OH porté par un carbone saturé : les molécules formées au laboratoire (Alc-1, Alc-2, Alc-3) sont des alcools modèles dessinés à partir des atomes assemblés.",
    functionalGroups: ["R–OH"],
    memberSpeciesIds: ["ethanol", "glycerol"],
    schematic: "alcohol",
    color: "#35e0ff",
  },
  {
    id: "amines",
    nameFr: "Amines",
    descriptionFr:
      "Groupe –NH₂ : base de Brønsted faible (pKa du conjugué ≈ 9–10), neutralisation par un acide carboxylique en sel d'ammonium.",
    functionalGroups: ["R–NH₂"],
    memberSpeciesIds: ["methylamine"],
    schematic: "amine",
    color: "#9d7bff",
  },
  {
    id: "aromatiques",
    nameFr: "Composés aromatiques",
    descriptionFr:
      "Cycle benzénique à 6 électrons π délocalisés (règle de Hückel) : stabilité accrue, réactivité de substitution plutôt que d'addition.",
    functionalGroups: ["Ar–H"],
    memberSpeciesIds: ["benzene"],
    schematic: "aromatic",
    color: "#5dffa0",
  },
  {
    id: "sels-ioniques",
    nameFr: "Sels ioniques",
    descriptionFr:
      "Association d'un cation et d'un anion : dissociation totale dans l'eau, conductivité ionique et réactions de précipitation.",
    functionalGroups: ["M⁺ X⁻"],
    memberSpeciesIds: ["chlorure-de-sodium", "nitrate-de-sodium", "chlorure-d-hydrogene"],
    schematic: "ion",
    color: "#ff5d7a",
  },
];

/* ------------------------------------------------------------------ */
/* Organismes modèles (tests d'effets)                                */
/* ------------------------------------------------------------------ */

export type ModelOrganismId = "parametie" | "daphnie" | "levure" | "plantule";

export interface ModelOrganismSpec {
  id: ModelOrganismId;
  nameFr: string;
  kindFr: string;
  /** Milieu de culture abstrait (aucun protocole réel). */
  mediumFr: string;
  /** Fréquences cardiaques/battements de référence affichées comme modèle pédagogique. */
  baselineBpm: number;
  /** Zone de pH de confort. */
  phComfort: [number, number];
  /** Température de confort (°C). */
  tempComfort: [number, number];
  /** Tolérance osmotique (mOsm/L). */
  osmolarityComfort: [number, number];
  /** Indicateur d'activité observé. */
  observableFr: string;
  noteFr: string;
}

export const MODEL_ORGANISMS: readonly ModelOrganismSpec[] = [
  {
    id: "parametie",
    nameFr: "Paramécie (cellule unique)",
    kindFr: "Protozoaire cilié modèle",
    mediumFr: "Goutte d'eau douce enrichie (milieu abstrait)",
    baselineBpm: 96,
    phComfort: [6.5, 7.5],
    tempComfort: [20, 28],
    osmolarityComfort: [40, 120],
    observableFr: "Fréquence de battement des cils (cycles/min)",
    noteFr:
      "Modèle pédagogique à réponse monotone : aucune donnée de toxicité réelle n'est utilisée ni affichée.",
  },
  {
    id: "daphnie",
    nameFr: "Daphnie (petit crustacé)",
    kindFr: "Organisme aquatique modèle",
    mediumFr: "Eau douce claire (milieu abstrait)",
    baselineBpm: 220,
    phComfort: [6.5, 8.5],
    tempComfort: [18, 24],
    osmolarityComfort: [30, 90],
    observableFr: "Fréquence cardiaque observable (battements/min)",
    noteFr:
      "Modèle pédagogique : la fréquence cardiaque simulée illustre la sensibilité de l'organisme aux conditions du milieu, sans valeur écotoxicologique.",
  },
  {
    id: "levure",
    nameFr: "Levure (champignon unicellulaire)",
    kindFr: "Organisme fermentaire modèle",
    mediumFr: "Milieu sucré de démonstration (abstrait)",
    baselineBpm: 60,
    phComfort: [4.5, 6.0],
    tempComfort: [24, 32],
    osmolarityComfort: [150, 600],
    observableFr: "Production de CO₂ (bulles/min, échelle relative)",
    noteFr:
      "Modèle pédagogique : le CO₂ produit est un indicateur de fermentation, exprimé en échelle relative et non en rendement industriel.",
  },
  {
    id: "plantule",
    nameFr: "Plantule (végétal vasculaire)",
    kindFr: "Organisme photosynthétique modèle",
    mediumFr: "Solution minérale diluée (abstraite)",
    baselineBpm: 35,
    phComfort: [5.5, 7.0],
    tempComfort: [18, 26],
    osmolarityComfort: [20, 80],
    observableFr: "Activité de turgescence (0 à 100 %)",
    noteFr:
      "Modèle pédagogique : la turgescence simulée illustre la sensibilité osmotique, sans agronomie réelle.",
  },
];

/* ------------------------------------------------------------------ */
/* Conduite d'une expérience                                          */
/* ------------------------------------------------------------------ */

export interface LabAddStep {
  kind: "add";
  speciesId: string;
  /** Volume versé en mL (les solides sont simulés par une masse convertie en volume apparent). */
  volumeMl: number;
  /** Masse en g pour les espèces solides (facultatif). */
  massG?: number;
  /** Concentration de la solution versée (mol·L⁻¹), par défaut 1,0. */
  concentrationMPerL?: number;
  toolId?: LabToolId;
}

export type LabStep = LabAddStep;

export interface LabInput {
  vesselId: VesselId;
  steps: LabStep[];
  /** Instruments activés (pH-mètre, conductimètre, thermomètre…). */
  tools: LabToolId[];
  /** Température du bain ou de la plaque chauffante (°C). */
  targetTemperatureC?: number;
  modelOrganismId?: ModelOrganismId;
  /** Fraction de l'échantillon prélevée par pipette pour le test sur organisme (0 à 1). */
  sampleFraction?: number;
}

export interface LabSolutionState {
  /** Volume total en mL (approximation d'additivité). */
  volumeMl: number;
  /** Couleur affichée (hexadécimal) et libellé lisible. */
  colorHex: string;
  colorLabelFr: string;
  /** Moles totales par espèce introduite. */
  amountsMolMmol: Record<string, number>;
  /** Turbidité relative 0–1 (précipités). */
  turbidity: number;
  /** Présence de bulles (dégagement gazeux simulé). */
  bubbling: boolean;
}

export interface LabMetric {
  labelFr: string;
  value: number | string;
  unit: string;
  status: PropertyStatus;
  noteFr?: string;
}

export interface LabReactionRecord {
  id: string;
  equation: string;
  titleFr: string;
  kind: "neutralisation" | "precipitation" | "hydrolyse-ester" | "oxydo-reduction-scolaire" | "dissolution";
  convertedPercent: number;
  drivingForceFr: string;
  noteFr: string;
}

export interface LabOrganismResult {
  organismId: ModelOrganismId;
  organismNameFr: string;
  observableFr: string;
  baseline: number;
  observed: number;
  unit: string;
  /** Effet qualitatif : « inchangé », « ralenti », « accéléré », « stress marqué ». */
  effectFr: string;
  severity: 0 | 1 | 2 | 3;
  explanationFr: string;
  disclaimerFr: string;
}

export interface LabFamilyMatch {
  familyId: string;
  nameFr: string;
  color: string;
  reasonFr: string;
  functionalGroups: string[];
}

export interface LabAnimationFrame {
  /** Instant relatif (s). */
  t: number;
  /** Niveau de remplissage animé (0–1). */
  fillLevel: number;
  /** Intensité des bulles (0–1). */
  bubbleIntensity: number;
  /** Intensité de la couleur (0–1). */
  colorIntensity: number;
  /** Turbidité (0–1). */
  turbidity: number;
  /** Points d'éclaboussure/mélange (agitation) — coordonnées normalisées 0–1. */
  swirl: Array<{ x: number; y: number; r: number }>;
  /** Libellé d'étape en français. */
  captionFr: string;
}

export interface LabMoleculeDraft {
  /** Nombre d'atomes par élément de la molécule assemblée. */
  composition: Record<string, number>;
  /** Formule brute normalisée (notation de Hill). */
  formula: string;
  /** Masse molaire calculée (g/mol), `null` si un élément n'a pas de masse standard. */
  molarMassGPerMol: number | null;
  /** Familles détectées par correspondance fonctionnelle. */
  families: LabFamilyMatch[];
  /** Nom d'usage attribué au composé créé. */
  proposedNameFr: string;
  /** Numéro d'identification interne du composé créé. */
  compoundCode: string;
  /** Estimation des propriétés pédagogiques déduites de la composition. */
  properties: LabMetric[];
  warningsFr: string[];
}

export interface LabOutput {
  vesselId: VesselId;
  solution: LabSolutionState;
  metrics: LabMetric[];
  reactions: LabReactionRecord[];
  /** Courbe du pH (ou de la conductivité) au fil des ajouts, en mL cumulés. */
  titrationCurve: Array<{ volumeMl: number; ph: number; conductivity: number; colorHex: string; colorLabelFr: string }>;
  /** Équivalent de titrage : volume à l'équivalence détecté par le saut de pH. */
  equivalenceMl: number | null;
  /** Anomalies détectées (verrerie débordante, absence d'eau…). */
  warningsFr: string[];
  /** Résultat du test sur organisme modèle (facultatif). */
  organism: LabOrganismResult | null;
  /** Séquences d'animation déterministes (12 images indexées). */
  animation: LabAnimationFrame[];
  /** Molécule assemblée dans l'atelier de synthèse (facultatif). */
  molecule: LabMoleculeDraft | null;
  /** Bilan de charge du modèle (équivalents par litre de chaque signe). */
  chargeBalance: { cationsEqPerL: number; anionsEqPerL: number };
  /** Synthèse rédigée automatiquement (compte rendu court). */
  summaryFr: string;
  /** Rappel de sécurité affiché en permanence. */
  safetyNoticeFr: string;
}

export interface WetLabEngineInput {
  /** Mode « solution » : conduite d'une expérience sur la paillasse. */
  experiment: LabInput;
  /** Mode « molécule » : atomes assemblés dans l'atelier (symbole -> quantité). */
  moleculeAtoms?: Record<string, number>;
}

export interface LabExperimentDefinition {
  id: LabExperimentId;
  titleFr: string;
  subtitleFr: string;
  objectivesFr: string[];
  speciesIds: string[];
  stepsFr: string[];
  levelFr: string;
}

export type LabExperimentId =
  | "acide-base-indicateur"
  | "titrage-soude"
  | "precipitation"
  | "esterification"
  | "dissolution-sels"
  | "electrochimie-pile"
  | "test-organisme";
