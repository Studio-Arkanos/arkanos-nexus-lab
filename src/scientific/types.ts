/**
 * Types du domaine scientifique — indépendants de l'interface.
 * Toute valeur affichée porte un statut de provenance explicite.
 */

export type PropertyStatus = "measured" | "database" | "computed" | "illustrative" | "unknown";

export interface ScientificSource {
  id: string;
  provider: string;
  recordId?: string;
  title?: string;
  url?: string;
  apiUrl?: string;
  documentationUrl?: string;
  retrievedAt: string;
  publishedAt?: string;
  license?: string;
  notes?: string;
}

export interface ScientificProperty {
  key: string;
  label: string;
  value: number | string | null;
  unit?: string;
  status: PropertyStatus;
  method?: string;
  conditions?: Record<string, string | number>;
  uncertainty?: string;
  sourceIds: string[];
  note?: string;
}

export type ElementBlock = "s" | "p" | "d" | "f";

export interface ChemicalElement {
  atomicNumber: number;
  symbol: string;
  name: string;
  nameFr: string;
  atomicWeight: number | null;
  atomicWeightRaw: string | null;
  group: number | null;
  period: number;
  block: ElementBlock;
  category: string | null;
  electronConfiguration: string | null;
  electronConfigurationPredicted: boolean;
  electronegativity: number | null;
  atomicRadius_pm: number | null;
  ionizationEnergy_eV: number | null;
  electronAffinity_eV: number | null;
  oxidationStates: string | null;
  standardState: string | null;
  meltingPoint_K: number | null;
  boilingPoint_K: number | null;
  density_g_cm3: number | null;
  yearDiscovered: string | null;
  cpkHexColor: string | null;
}

export interface ElementDataset {
  schemaVersion: number;
  datasetId: string;
  retrievedAt: string;
  source: ScientificSource;
  units: Record<string, string>;
  elements: ChemicalElement[];
}

export interface MoleculeSummary {
  id: string;
  cid: number;
  nameFr: string;
  title: string | null;
  iupacName: string | null;
  formula: string | null;
  molecularWeight: number | null;
  category: string;
  has2d: boolean;
  has3d: boolean;
  inchikey: string | null;
}

export interface MoleculeRecord {
  schemaVersion: number;
  id: string;
  cid: number;
  nameFr: string;
  title: string | null;
  iupacName: string | null;
  category: string;
  formula: string | null;
  molecularWeight: number | null;
  exactMass: number | null;
  monoisotopicMass: number | null;
  smiles: string | null;
  connectivitySmiles: string | null;
  inchi: string | null;
  inchikey: string | null;
  charge: number | null;
  xlogp: number | null;
  tpsa: number | null;
  hBondDonorCount: number | null;
  hBondAcceptorCount: number | null;
  rotatableBondCount: number | null;
  heavyAtomCount: number | null;
  structures: {
    sdf2d: string | null;
    sdf3d: string | null;
  };
  provenance: ScientificSource[];
}

export interface MoleculeIndex {
  schemaVersion: number;
  datasetId: string;
  generatedAt: string;
  source: Omit<ScientificSource, "id" | "retrievedAt">;
  count: number;
  molecules: MoleculeSummary[];
}

/** Résultat explicite : jamais d'estimation silencieuse. */
export type Result<T, E = string> =
  | { ok: true; value: T }
  | { ok: false; error: E; unsupported?: boolean };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const fail = <E>(error: E, unsupported = false): Result<never, E> => ({
  ok: false,
  error,
  unsupported,
});
