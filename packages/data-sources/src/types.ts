import type { ScientificSource } from "@nexus-lab/domain";

/**
 * Contrat ScientificDataProvider (cahier des charges §9.2) :
 * fournisseur externe optionnel avec recherche, récupération datée,
 * cache local explicite et respect strict du mode hors ligne.
 */
export interface RemoteCompoundRecord {
  cid: number;
  title: string | null;
  iupacName: string | null;
  formula: string | null;
  molecularWeight: number | null;
  exactMass: number | null;
  monoisotopicMass: number | null;
  smiles: string | null;
  inchi: string | null;
  inchikey: string | null;
  charge: number | null;
  xlogp: number | null;
  tpsa: number | null;
  hBondDonorCount: number | null;
  hBondAcceptorCount: number | null;
  rotatableBondCount: number | null;
  heavyAtomCount: number | null;
  sdf2d: string | null;
  provenance: ScientificSource;
}

export interface CachedCompoundEntry {
  cacheKey: string;
  queryNormalized: string;
  cid: number;
  record: RemoteCompoundRecord;
  cachedAt: string;
}

export interface CompoundCacheStore {
  getByKey(cacheKey: string): Promise<CachedCompoundEntry | null>;
  getByQuery(queryNormalized: string): Promise<CachedCompoundEntry | null>;
  put(entry: CachedCompoundEntry): Promise<void>;
  list(): Promise<CachedCompoundEntry[]>;
  delete?(cacheKey: string): Promise<void>;
}

export type RemoteLookupResult =
  | { ok: true; record: RemoteCompoundRecord; fromCache: boolean; cachedAt: string }
  | { ok: false; reason: "offline" | "not_found" | "rate_limited" | "cancelled" | "invalid_input" | "network_error"; message: string };

export interface LookupOptions {
  signal?: AbortSignal;
  isOnline?: () => boolean;
  /** Interroge uniquement le cache local (ex. mode hors ligne ou prévisualisation cache). */
  cacheOnly?: boolean;
  /** Durée maximale de validité souhaitée avant rafraîchissement (ms ; par défaut 30 jours). */
  maxAgeMs?: number;
}

export interface ScientificDataProvider {
  readonly id: string;
  readonly name: string;
  lookup(query: string, options?: LookupOptions): Promise<RemoteLookupResult>;
  listCached(): Promise<CachedCompoundEntry[]>;
}
