import type { MolarMassResult, SdfMolecule } from "@nexus-lab/chemistry";
import type { CalculationStatus } from "@nexus-lab/simulation-contracts";

export type MoleculeFormat = "sdf" | "mol" | "smiles" | "inchi" | "xyz" | "pdb" | "mol2" | "cml";

/** Sous-ensemble typé de RDKit_minimal.js utilisé par NEXUS LAB (sans dépendance DOM). */
export interface RdkitLogLike {
  get_buffer(): string;
  clear_buffer(): void;
  delete(): void;
}

export interface RdkitMolLike {
  is_valid(): boolean;
  get_smiles(): string;
  get_inchi(): string;
  get_molblock(): string;
  get_v2Kmolblock(): string;
  get_v3Kmolblock(): string;
  get_descriptors(): string;
  get_stereo_tags(): string;
  get_svg(width?: number, height?: number): string;
  get_svg_with_highlights(detailsJson: string): string;
  set_new_coords(useCoordGen?: boolean): boolean;
  add_hs(): string;
  delete(): void;
}

export interface RdkitModuleLike {
  version(): string;
  prefer_coordgen?(prefer: boolean): void;
  get_mol(input: string, detailsJson?: string): RdkitMolLike | null;
  get_inchikey_for_inchi(inchi: string): string;
  set_log_capture(logName: string): RdkitLogLike | null;
}

export interface RdkitChiralCenter {
  atomIndex: number;
  configuration: string;
}

export interface RdkitBondStereo {
  atomA: number;
  atomB: number;
  configuration: string;
}

export interface RdkitStereoAnalysis {
  chiralCenters: RdkitChiralCenter[];
  bondStereo: RdkitBondStereo[];
  totalStereoCenters: number;
  unspecifiedStereoCenters: number;
}

export interface RdkitDescriptors {
  exactmw: number;
  amw: number;
  tpsa: number;
  clogp: number;
  hbd: number;
  hba: number;
  rotatableBonds: number;
  heavyAtoms: number;
  atoms: number;
  rings: number;
  aromaticRings: number;
  fractionCsp3: number;
}

export interface RdkitValenceReport {
  valid: boolean;
  diagnostics: string[];
  rawLog: string;
}

export interface RdkitAnalysisOutput {
  valid: boolean;
  diagnostics: string[];
  rawLog: string;
  inputFormat: MoleculeFormat;
  canonicalSmiles: string | null;
  inchi: string | null;
  inchikey: string | null;
  formula: string | null;
  formalCharge: number;
  atomCount: number;
  heavyAtomCount: number;
  bondCount: number;
  molblockV2000: string | null;
  parsedStructure: SdfMolecule | null;
  elementCounts: Record<string, number>;
  exactMass: number | null;
  rdkitAvgMolWt: number | null;
  molarMass: MolarMassResult | null;
  stereo: RdkitStereoAnalysis | null;
  descriptors: RdkitDescriptors | null;
  svg: string | null;
  rdkitVersion: string;
}

export interface RdkitAnalyzeInput {
  text: string;
  format?: MoleculeFormat;
  regenerateCoords?: boolean;
  svgWidth?: number;
  svgHeight?: number;
  svgTheme?: "dark" | "light";
  /** Poids atomiques par symbole pour calculer la masse molaire et la composition % cohérentes avec PubChem. */
  atomicWeights?: Record<string, number | null>;
}

export type RdkitCoreResult =
  | { ok: true; value: RdkitAnalysisOutput }
  | { ok: false; error: string; unsupported: boolean; rawLog?: string };

export interface RdkitRunner {
  isAvailable(): Promise<boolean>;
  analyze(
    input: RdkitAnalyzeInput,
    options?: {
      signal?: AbortSignal;
      onStatusChange?: (status: CalculationStatus) => void;
    },
  ): Promise<RdkitCoreResult>;
  dispose(): void;
}
