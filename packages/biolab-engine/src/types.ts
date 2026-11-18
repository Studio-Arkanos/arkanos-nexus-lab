import type { PropertyStatus } from "@nexus-lab/domain";

export type BioScenarioId =
  | "enzyme-kinetics"
  | "membrane-osmosis"
  | "central-dogma"
  | "cellular-respiration";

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
  category: "Enzymologie" | "Membrane" | "Génétique scolaire" | "Métabolisme";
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

export type BioLabInput =
  | EnzymeKineticsInput
  | MembraneOsmosisInput
  | CentralDogmaInput
  | CellularRespirationInput;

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
  shape: "circle" | "oval" | "capsule" | "wall";
}

export interface CellModelSpec {
  id: CellModelId;
  title: string;
  subtitle: string;
  scaleNote: string;
  disclosure: BioModelDisclosure;
  organelles: CellOrganelleSpec[];
}
