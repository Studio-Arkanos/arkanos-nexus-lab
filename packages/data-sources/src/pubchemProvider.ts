import type { ScientificSource } from "@nexus-lab/domain";
import type {
  CachedCompoundEntry,
  CompoundCacheStore,
  LookupOptions,
  RemoteCompoundRecord,
  RemoteLookupResult,
  ScientificDataProvider,
} from "./types";

const PUBCHEM_BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug";
const PROPERTY_FIELDS = [
  "Title",
  "IUPACName",
  "MolecularFormula",
  "MolecularWeight",
  "ExactMass",
  "MonoisotopicMass",
  "CanonicalSMILES",
  "IsomericSMILES",
  "SMILES",
  "ConnectivitySMILES",
  "InChI",
  "InChIKey",
  "Charge",
  "XLogP",
  "TPSA",
  "HBondDonorCount",
  "HBondAcceptorCount",
  "RotatableBondCount",
  "HeavyAtomCount",
].join(",");

const DEFAULT_MIN_INTERVAL_MS = 250; // ≤ 4 req/s (limite PubChem = 5 req/s)
const DEFAULT_TIMEOUT_MS = 9000;
const DEFAULT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function normalizePubChemQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

export class InMemoryCompoundCache implements CompoundCacheStore {
  private readonly items = new Map<string, CachedCompoundEntry>();

  async getByKey(cacheKey: string): Promise<CachedCompoundEntry | null> {
    return this.items.get(cacheKey) ?? null;
  }

  async getByQuery(queryNormalized: string): Promise<CachedCompoundEntry | null> {
    for (const entry of this.items.values()) {
      if (entry.queryNormalized === queryNormalized || String(entry.cid) === queryNormalized) return entry;
    }
    return null;
  }

  async put(entry: CachedCompoundEntry): Promise<void> {
    this.items.set(entry.cacheKey, entry);
  }

  async list(): Promise<CachedCompoundEntry[]> {
    return [...this.items.values()].sort((a, b) => b.cachedAt.localeCompare(a.cachedAt));
  }

  async delete(cacheKey: string): Promise<void> {
    this.items.delete(cacheKey);
  }
}

export interface PubChemProviderOptions {
  cache?: CompoundCacheStore;
  fetchImpl?: typeof fetch;
  minIntervalMs?: number;
  timeoutMs?: number;
  now?: () => Date;
}

function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/**
 * Fournisseur optionnel PubChem PUG REST (nom / CID → fiche + SDF 2D) :
 * - déclenché uniquement sur action explicite ;
 * - limite de débit stricte (≤ 4 req/s) ;
 * - cache local daté ;
 * - ne demande jamais de champ de toxicité, protocole ou danger réglementé.
 */
export class PubChemDataProvider implements ScientificDataProvider {
  readonly id = "pubchem-pug-rest";
  readonly name = "PubChem (NCBI/NLM)";

  private readonly cache: CompoundCacheStore;
  private readonly fetchFn: typeof fetch | undefined;
  private readonly minIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly now: () => Date;
  private lastRequestAt = 0;

  constructor(opts: PubChemProviderOptions = {}) {
    this.cache = opts.cache ?? new InMemoryCompoundCache();
    this.fetchFn = opts.fetchImpl ?? (typeof globalThis.fetch === "function" ? globalThis.fetch.bind(globalThis) : undefined);
    this.minIntervalMs = opts.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.now = opts.now ?? (() => new Date());
  }

  async listCached(): Promise<CachedCompoundEntry[]> {
    return this.cache.list();
  }

  private async waitRateLimit(signal?: AbortSignal): Promise<void> {
    if (this.minIntervalMs <= 0) return;
    const elapsed = Date.now() - this.lastRequestAt;
    const wait = this.minIntervalMs - elapsed;
    if (wait > 0) {
      await new Promise<void>((resolve, reject) => {
        if (signal?.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        const timer = setTimeout(() => {
          cleanup();
          resolve();
        }, wait);
        const onAbort = () => {
          clearTimeout(timer);
          cleanup();
          reject(new DOMException("Aborted", "AbortError"));
        };
        const cleanup = () => signal?.removeEventListener("abort", onAbort);
        signal?.addEventListener("abort", onAbort, { once: true });
      });
    }
    this.lastRequestAt = Date.now();
  }

  private async fetchChecked(url: string, signal?: AbortSignal): Promise<Response> {
    if (!this.fetchFn) throw new Error("API fetch indisponible.");
    await this.waitRateLimit(signal);
    const controller = new AbortController();
    const onParentAbort = () => controller.abort();
    signal?.addEventListener("abort", onParentAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchFn(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onParentAbort);
    }
  }

  async lookup(rawQuery: string, options: LookupOptions = {}): Promise<RemoteLookupResult> {
    const cleaned = rawQuery.trim().replace(/\s+/g, " ");
    if (!cleaned || cleaned.length > 160) {
      return {
        ok: false,
        reason: "invalid_input",
        message: cleaned ? "Requête trop longue (160 caractères maximum)." : "Saisissez un nom de composé (anglais recommandé pour PubChem) ou un CID.",
      };
    }
    if (/[\r\n<>]/.test(cleaned)) {
      return { ok: false, reason: "invalid_input", message: "Caractères non autorisés dans la requête." };
    }
    if (options.signal?.aborted) {
      return { ok: false, reason: "cancelled", message: "Recherche annulée." };
    }

    const qNorm = normalizePubChemQuery(cleaned);
    const maxAgeMs = options.maxAgeMs ?? DEFAULT_MAX_AGE_MS;

    // 1. Cache local daté en priorité si frais ou hors ligne
    const cached = await this.cache.getByQuery(qNorm);
    const online = options.isOnline ? options.isOnline() : typeof navigator !== "undefined" ? navigator.onLine : true;

    if (cached) {
      const age = this.now().getTime() - Date.parse(cached.cachedAt);
      if (options.cacheOnly || !online || age <= maxAgeMs) {
        return { ok: true, record: cached.record, fromCache: true, cachedAt: cached.cachedAt };
      }
    }

    if (options.cacheOnly || !online) {
      return {
        ok: false,
        reason: "offline",
        message: "Hors ligne : ce composé ne figure pas encore dans votre cache local daté.",
      };
    }

    if (!this.fetchFn) {
      return { ok: false, reason: "network_error", message: "Client HTTP indisponible dans cet environnement." };
    }

    try {
      // 2. Résolution nom → CID (ou CID direct)
      let cid: number | null = /^\d{1,12}$/.test(cleaned) ? Number(cleaned) : null;
      if (cid === null) {
        const cidUrl = `${PUBCHEM_BASE}/compound/name/${encodeURIComponent(cleaned)}/cids/JSON`;
        const cidRes = await this.fetchChecked(cidUrl, options.signal);
        if (cidRes.status === 404) {
          return { ok: false, reason: "not_found", message: `Aucun composé PubChem trouvé pour « ${cleaned} ».` };
        }
        if (cidRes.status === 429 || cidRes.status === 503) {
          return { ok: false, reason: "rate_limited", message: "Quota PubChem momentanément atteint. Patientez quelques secondes avant de réessayer." };
        }
        if (!cidRes.ok) {
          return { ok: false, reason: "network_error", message: `Erreur HTTP PubChem (${cidRes.status}).` };
        }
        const cidJson = (await cidRes.json()) as { IdentifierList?: { CID?: number[] } };
        const first = cidJson.IdentifierList?.CID?.[0];
        if (!first || !Number.isFinite(first)) {
          return { ok: false, reason: "not_found", message: `Aucun CID retourné pour « ${cleaned} ».` };
        }
        cid = first;
      }

      // Vérifie si ce CID est déjà en cache frais (ex. requête par synonyme → même CID)
      const cachedByCid = await this.cache.getByKey(`cid:${cid}`);
      if (cachedByCid && this.now().getTime() - Date.parse(cachedByCid.cachedAt) <= maxAgeMs) {
        return { ok: true, record: cachedByCid.record, fromCache: true, cachedAt: cachedByCid.cachedAt };
      }

      // 3. Propriétés PubChem
      const propsUrl = `${PUBCHEM_BASE}/compound/cid/${cid}/property/${PROPERTY_FIELDS}/JSON`;
      const propsRes = await this.fetchChecked(propsUrl, options.signal);
      if (propsRes.status === 404) {
        return { ok: false, reason: "not_found", message: `Composé CID ${cid} introuvable sur PubChem.` };
      }
      if (propsRes.status === 429 || propsRes.status === 503) {
        return { ok: false, reason: "rate_limited", message: "Quota PubChem momentanément atteint. Réessayez plus tard." };
      }
      if (!propsRes.ok) {
        return { ok: false, reason: "network_error", message: `Erreur propriétés PubChem (${propsRes.status}).` };
      }
      const propsJson = (await propsRes.json()) as { PropertyTable?: { Properties?: Array<Record<string, unknown>> } };
      const p = propsJson.PropertyTable?.Properties?.[0];
      if (!p) {
        return { ok: false, reason: "not_found", message: `Données vides pour le CID ${cid}.` };
      }

      // 4. SDF 2D (non bloquant si 404 sur certains sels)
      let sdf2d: string | null = null;
      const sdfUrl = `${PUBCHEM_BASE}/compound/cid/${cid}/record/SDF?record_type=2d`;
      try {
        const sdfRes = await this.fetchChecked(sdfUrl, options.signal);
        if (sdfRes.ok) {
          const text = await sdfRes.text();
          if (text.trim().length > 20 && /V2000|V3000/.test(text)) sdf2d = text;
        }
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") throw e;
      }

      const retrievedAt = this.now().toISOString();
      const provenance: ScientificSource = {
        id: `pubchem-cid-${cid}`,
        provider: "PubChem (NCBI/NLM)",
        recordId: String(cid),
        url: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`,
        apiUrl: propsUrl,
        documentationUrl: "https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest",
        retrievedAt,
        license: "Domaine public (NCBI/NLM) — citation demandée",
        notes: "Recherche en ligne ponctuelle à la demande ; donnée externe mise en cache localement.",
      };

      const record: RemoteCompoundRecord = {
        cid,
        title: asStr(p.Title),
        iupacName: asStr(p.IUPACName),
        formula: asStr(p.MolecularFormula),
        molecularWeight: asNum(p.MolecularWeight),
        exactMass: asNum(p.ExactMass),
        monoisotopicMass: asNum(p.MonoisotopicMass),
        smiles: asStr(p.IsomericSMILES) ?? asStr(p.SMILES) ?? asStr(p.CanonicalSMILES) ?? asStr(p.ConnectivitySMILES),
        inchi: asStr(p.InChI),
        inchikey: asStr(p.InChIKey),
        charge: asNum(p.Charge),
        xlogp: asNum(p.XLogP),
        tpsa: asNum(p.TPSA),
        hBondDonorCount: asNum(p.HBondDonorCount),
        hBondAcceptorCount: asNum(p.HBondAcceptorCount),
        rotatableBondCount: asNum(p.RotatableBondCount),
        heavyAtomCount: asNum(p.HeavyAtomCount),
        sdf2d,
        provenance,
      };

      const entry: CachedCompoundEntry = {
        cacheKey: `cid:${cid}`,
        queryNormalized: qNorm,
        cid,
        record,
        cachedAt: retrievedAt,
      };
      await this.cache.put(entry);

      return { ok: true, record, fromCache: false, cachedAt: retrievedAt };
    } catch (e) {
      if ((e instanceof DOMException && e.name === "AbortError") || options.signal?.aborted) {
        return { ok: false, reason: "cancelled", message: "Recherche PubChem annulée ou délai dépassé." };
      }
      return {
        ok: false,
        reason: "network_error",
        message: e instanceof Error ? `Erreur réseau PubChem : ${e.message}` : "Erreur réseau PubChem.",
      };
    }
  }
}
