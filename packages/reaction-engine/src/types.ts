import type { ElementCounts } from "@nexus-lab/chemistry";

export type ReactionArrow = "->" | "<->" | "=";

export interface ParsedEquationSpecies {
  rawFormula: string;
  formula: string;
  state: "s" | "l" | "g" | "aq" | null;
  userCoefficient: number | null;
  counts: ElementCounts;
  charge: number;
  isElectron: boolean;
}

export interface ParsedEquation {
  raw: string;
  arrow: ReactionArrow;
  reactants: ParsedEquationSpecies[];
  products: ParsedEquationSpecies[];
  elements: string[];
  hasCharges: boolean;
  userProvidedCoefficients: boolean;
}

export interface BalancedSpecies {
  rawFormula: string;
  formula: string;
  state: "s" | "l" | "g" | "aq" | null;
  coefficient: number;
  charge: number;
  counts: ElementCounts;
  molarMassGPerMol: number | null;
}

export interface ConservationCheckRow {
  target: string;
  kind: "element" | "charge";
  reactantsTotal: number;
  productsTotal: number;
  conserved: boolean;
}

export interface EquationBalanceInput {
  equation: string;
}

export type EquationValidityClassification = "mathematically_balanced" | "curated_reference";

export interface EquationBalanceOutput {
  inputEquation: string;
  balancedEquation: string;
  arrow: ReactionArrow;
  reactants: BalancedSpecies[];
  products: BalancedSpecies[];
  conservation: ConservationCheckRow[];
  steps: string[];
  classification: EquationValidityClassification;
  curatedMatchId: string | null;
  reactantMassTotalPerMolReaction: number | null;
  productMassTotalPerMolReaction: number | null;
  thermodynamicPlausibilityEvaluated: false;
  safetyNotice: string;
}

export type ReactionCategory =
  | "combinaison"
  | "decomposition"
  | "acido-basique"
  | "oxydoreduction"
  | "precipitation"
  | "combustion-theorique"
  | "changement-etat";

export interface CuratedReaction {
  id: string;
  titleFr: string;
  category: ReactionCategory;
  unbalancedEquation: string;
  balancedEquation: string;
  descriptionFr: string;
  pedagogicalNote: string;
  limitsNote: string;
  sourceLabel: string;
  physicalTransformation?: boolean;
}

/* ---- Virtual Lab ---- */

export type VirtualExperimentId =
  | "density-identification"
  | "aqueous-dilution"
  | "ph-pedagogical"
  | "phase-change-water"
  | "mass-conservation";

export interface VirtualLabInput {
  experimentId: VirtualExperimentId;
  params: Record<string, number | string | boolean>;
}

export interface VirtualLabMetric {
  label: string;
  value: number | string;
  unit?: string;
  status: "computed" | "database" | "illustrative";
}

export interface VirtualLabPoint {
  x: number;
  y: number;
  label?: string;
}

export interface VirtualLabTableRow {
  [column: string]: string | number;
}

export interface VirtualLabOutput {
  experimentId: VirtualExperimentId;
  titleFr: string;
  modelLevel: "L1" | "L3";
  summaryFr: string;
  metrics: VirtualLabMetric[];
  seriesLabel: { xLabel: string; yLabel: string };
  points: VirtualLabPoint[];
  tableColumns: string[];
  tableRows: VirtualLabTableRow[];
  visualState: Record<string, number | string | boolean>;
  explanationFr: string;
  educationalDisclaimer: string;
}
