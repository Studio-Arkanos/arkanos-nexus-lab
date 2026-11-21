import type { PropertyStatus } from "@nexus-lab/domain";

export type BioScenarioId =
  | "enzyme-kinetics"
  | "membrane-osmosis"
  | "central-dogma"
  | "cellular-respiration"
  | "photosynthesis"
  | "mitosis"
  | "dialysis"
  | "action-potential";

export type CellModelId = "eukaryote-animal" | "eukaryote-plant" | "prokaryote";

/**
 * Présentation normalisée exigée par le prompt maître (§7.4) pour chaque modèle biologique.
 */
export interface BioModelDisclosure {
  phenomenon: string;
  abstractionLevel: string;
  representedVariables: string[];
  ignoredVariables: string[];
  dataUsed: string;
  validityLimits: string[];
  illustrationVsPrediction: string;
}

export interface BioParamSpec {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface BioScenarioSpec {
  id: BioScenarioId;
  title: string;
  subtitle: string;
  category:
    | "Enzymologie"
    | "Membrane"
    | "Génétique scolaire"
    | "Métabolisme"
    | "Photosynthèse"
    | "Cycle cellulaire"
    | "Séparation membranaire"
    | "Neurophysiologie";
  /** Badge de provenance affiché en UI : toujours "pedagogicalModel". */
  badge: "pedagogicalModel";
  disclosure: BioModelDisclosure;
  references: Array<{ label: string; url?: string }>;
}

export interface EnzymeKineticsInput {
  scenarioId: "enzyme-kinetics";
  params: {
    /** Vitesse maximale théorique (µmol·L⁻¹·s⁻¹). */
    vMax: number;
    /** Constante de Michaelis Km (mmol·L⁻¹). */
    km: number;
    /** Concentration maximale de substrat tracée [S]max (mmol·L⁻¹). */
    maxSubstrate: number;
    /** Rapport adimensionnel d'inhibition compétitive schématique [I]/Ki (0 = sans inhibiteur). */
    inhibitorRatio: number;
  };
}

export interface MembraneOsmosisInput {
  scenarioId: "membrane-osmosis";
  params: {
    /** Osmolarité intracellulaire de référence (mOsm·L⁻¹). */
    internalOsmolarity_mOsm: number;
    /** Osmolarité du milieu extérieur (mOsm·L⁻¹). */
    externalOsmolarity_mOsm: number;
    /** Température (5 à 45 °C). */
    temperature_C: number;
  };
}

export interface CentralDogmaInput {
  scenarioId: "central-dogma";
  params: {
    /** Brin codant ADN 5' -> 3' (A, T, G, C uniquement, 3 à 90 nucléotides). */
    codingDna: string;
    /** Note contextuelle libre (contrôlée par le garde-fou sécurité). */
    label?: string;
  };
}

export interface CellularRespirationInput {
  scenarioId: "cellular-respiration";
  params: {
    /** Nombre théorique d'équivalents molaires de glucose. */
    glucoseMoles: number;
    /** Voie métabolique abstraite : 0 = respiration aérobie, 1 = fermentation lactique, 2 = fermentation éthanolique. */
    pathwayMode: 0 | 1 | 2;
  };
}

export interface PhotosynthesisInput {
  scenarioId: "photosynthesis";
  params: {
    /** Éclairement relatif reçu par le chloroplaste (0 à 1, sans unité physique). */
    lightIntensity: number;
    /** Concentration relative de CO₂ disponible (0 à 1). */
    co2Availability: number;
    /** Température du modèle (5 à 40 °C). */
    temperature_C: number;
    /** Durée d'observation du modèle (min). */
    durationMin: number;
  };
}

export type MitosisPhaseId = "prophase" | "metaphase" | "anaphase" | "telophase" | "cytocinese";

export interface MitosisInput {
  scenarioId: "mitosis";
  params: {
    /** Nombre de cellules initiales décrites par le modèle (1 à 8). */
    initialCells: number;
    /** Nombre de cycles de division simulés (1 à 4). */
    cycles: number;
    /** Temps de doublement scolaire (min) — 60 à 240. */
    doublingTimeMin: number;
  };
}

export type DialysisMode = "diffusion-simple" | "dialyse" | "filtration";

export interface DialysisInput {
  scenarioId: "dialysis";
  params: {
    /** Concentration initiale de la solution interne (mmol/L). */
    insideConcentration_mM: number;
    /** Concentration initiale du bain externe (mmol/L). */
    outsideConcentration_mM: number;
    /** Mode de séparation schématique. */
    mode: DialysisMode;
    /** Durée d'observation (min). */
    durationMin: number;
  };
}

export interface ActionPotentialInput {
  scenarioId: "action-potential";
  params: {
    /** Intensité du stimulus scolaire (0 à 1, seuil à 0,35). */
    stimulus: number;
    /** Température du modèle (10 à 40 °C) : influe sur la durée du potentiel. */
    temperature_C: number;
    /** Durée d'observation (ms) — 4 à 40. */
    durationMs: number;
  };
}

export type BioLabInput =
  | EnzymeKineticsInput
  | MembraneOsmosisInput
  | CentralDogmaInput
  | CellularRespirationInput
  | PhotosynthesisInput
  | MitosisInput
  | DialysisInput
  | ActionPotentialInput;

export interface BioSeries {
  name: string;
  color: string;
  points: Array<{ x: number; y: number }>;
}

export interface BioResultMetric {
  label: string;
  value: string;
  unit?: string;
  status: PropertyStatus;
}

export interface BioTableData {
  headers: string[];
  rows: Array<Array<string | number>>;
}

export interface BioLabOutput {
  scenarioId: BioScenarioId;
  title: string;
  summary: string;
  disclosure: BioModelDisclosure;
  metrics: BioResultMetric[];
  chart?: {
    title: string;
    xLabel: string;
    yLabel: string;
    series: BioSeries[];
  };
  table: BioTableData;
  explanation: string[];
  /** Schéma détaillé, déterministe et spécifique au scénario (trames calculées par le moteur). */
  scene?: BioScene;
  /** Présent pour `central-dogma` afin d'inspecter facilement brins & codons. */
  dogmaDetails?: {
    codingDna5to3: string;
    templateDna3to5: string;
    mrna5to3: string;
    gcPercent: number;
    codons: string[];
    aminoAcids3: string[];
    aminoAcids1: string;
    stoppedEarly: boolean;
  };
}

export interface CellOrganelleSpec {
  id: string;
  name: string;
  role: string;
  abstractionNote: string;
  x: number;
  y: number;
  color: string;
  shape: "circle" | "oval" | "capsule" | "wall" | "reticulum" | "stack" | "chain" | "star" | "elongated";
  /** Ordre de lecture pédagogique (1 = premier compartiment à aborder). */
  order?: number;
  /** Dimensions réelles indicatives, explicitement hors échelle dans le schéma. */
  realSizeNote?: string;
  /** Fonctions biologiques précises (liste courte, sans protocole). */
  functions?: string[];
  /** Compartiments partenaires (identifiants) pour la carte des relations. */
  partners?: string[];
  /** Secteur de la cellule où l'organite se trouve. */
  sector?: "membrane" | "cytosol" | "noyau" | "endosymbiote" | "paroi";
}

export interface CellModelSpec {
  id: CellModelId;
  title: string;
  subtitle: string;
  scaleNote: string;
  disclosure: BioModelDisclosure;
  organelles: CellOrganelleSpec[];
  /** Dimensions de référence du modèle, en micromètres (indicatives). */
  dimensionsNote?: string;
  /** Comparaison de taille pédagogique (objets familiers). */
  sizeComparisonFr?: string;
  /** Parcours de lecture conseillé (identifiants d'organites). */
  guidedTour?: string[];
}

/* Schémas détaillés (trames calculées par le moteur)                    */

export interface BioScenePrimitive {
  kind: "path" | "circle" | "ellipse" | "rect" | "line" | "polygon" | "text" | "arrow";
  points?: string;
  cx?: number;
  cy?: number;
  r?: number;
  rx?: number;
  ry?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  text?: string;
  color: string;
  fill?: string;
  width?: number;
  opacity?: number;
  dash?: boolean;
  anchor?: "start" | "middle" | "end";
  size?: number;
  /** Opacité/facteur animé selon la trame. */
  role?: string;
}

export interface BioSceneAnnotation {
  label: string;
  detail: string;
  x: number;
  y: number;
  color: string;
  order: number;
}

export interface BioSceneFrame {
  index: number;
  t: number;
  captionFr: string;
  primitives: BioScenePrimitive[];
  annotations?: BioSceneAnnotation[];
}

export interface BioScene {
  /** Modèle de représentation (version explicite, affichée dans l'interface). */
  modelVersion: string;
  /** Identifiant technique du schéma (pour la documentation et les tests). */
  kind: string;
  titleFr: string;
  captionFr: string;
  width: number;
  height: number;
  frames: BioSceneFrame[];
  /** Légende permanente, jamais masquée. */
  legendFr: string[];
  /** Ce que le schéma ne montre pas. */
  limitationsFr: string[];
}
