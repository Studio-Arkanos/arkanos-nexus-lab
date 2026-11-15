/**
 * @nexus-lab/simulation-contracts
 *
 * Contrats communs des moteurs scientifiques (cahier des charges §6) :
 * - niveaux de calcul L0–L4 ;
 * - métadonnées obligatoires d'un calcul (§6.1) ;
 * - interface `ScientificEngine` indépendante de l'interface graphique (§6.2) ;
 * - registre de moteurs : un moteur n'est annoncé disponible qu'après `isAvailable()`.
 *
 * Ce paquet n'a aucune dépendance d'exécution. Il n'effectue aucun calcul scientifique.
 */

/* ---------------- Niveaux de calcul ---------------- */

export type ModelLevel = "L0" | "L1" | "L2" | "L3" | "L4";

export const MODEL_LEVELS: ReadonlyArray<{ level: ModelLevel; key: string }> = [
  { level: "L0", key: "visualization" },
  { level: "L1", key: "deterministic" },
  { level: "L2", key: "cheminformatics" },
  { level: "L3", key: "specializedModel" },
  { level: "L4", key: "remoteCompute" },
];

/* ---------------- Métadonnées obligatoires ---------------- */

export type CalculationStatus = "pending" | "running" | "completed" | "cancelled" | "error" | "unsupported";

export interface CalculationMetadata {
  calculationId: string;
  engine: string;
  engineVersion: string;
  method: string;
  modelLevel: ModelLevel;
  status: CalculationStatus;
  /** SHA-256 hexadécimal de l'entrée sérialisée, ou `"sha256-unavailable"` si Web Crypto est absent. */
  inputHash: string;
  units: Record<string, string>;
  assumptions: string[];
  limitations: string[];
  warnings: string[];
  createdAt: string;
  durationMs: number;
}

/* ---------------- Validation et contexte ---------------- */

export interface ValidationIssue {
  code: string;
  message: string;
  path?: string;
  severity: "error" | "warning";
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export type PerformanceProfile = "essential" | "standard" | "advanced";

export interface EngineContext {
  locale?: string;
  profile?: PerformanceProfile;
  signal?: AbortSignal;
  /** Horloge injectable (tests). */
  now?: () => Date;
}

/* ---------------- Résultat ---------------- */

export type EngineResult<T = unknown> =
  | { ok: true; value: T; metadata: CalculationMetadata }
  | { ok: false; error: string; unsupported: boolean; metadata: CalculationMetadata };

/* ---------------- Interface d'un moteur ---------------- */

export interface ScientificEngine<I = unknown, O = unknown> {
  /** Identifiant stable (kebab-case). */
  id: string;
  /** Version SemVer du moteur (indépendante de la version de l'application). */
  version: string;
  /** Nom lisible (français). */
  name: string;
  modelLevel: ModelLevel;
  capabilities: string[];
  /** Vrai uniquement si le moteur peut réellement s'exécuter ici (dépendances chargées, plateforme compatible). */
  isAvailable(): Promise<boolean>;
  validateInput(input: unknown): ValidationResult;
  run(input: I, context?: EngineContext): Promise<EngineResult<O>>;
}

/** Description d'un moteur telle qu'affichée dans l'interface (EngineManifest du cahier des charges §7.1). */
export interface EngineManifest {
  id: string;
  version: string;
  name: string;
  modelLevel: ModelLevel;
  capabilities: string[];
  available: boolean;
  /** Raison lisible lorsque le moteur est indisponible ou seulement prévu. */
  note?: string;
}

/* ---------------- Utilitaires ---------------- */

export function newCalculationId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  // Repli (contexte non sécurisé) : identifiant non cryptographique mais unique dans la session.
  return `calc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Sérialisation stable (clés triées) pour hacher une entrée indépendamment de l'ordre des propriétés. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export const SHA256_UNAVAILABLE = "sha256-unavailable";

/** SHA-256 hexadécimal via Web Crypto. Renvoie `SHA256_UNAVAILABLE` si l'API est absente (jamais une valeur inventée). */
export async function sha256Hex(text: string): Promise<string> {
  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;
  if (!subtle) return SHA256_UNAVAILABLE;
  try {
    const bytes = new TextEncoder().encode(text);
    const digest = await subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return SHA256_UNAVAILABLE;
  }
}

export interface MetadataInit {
  engine: Pick<ScientificEngine, "id" | "version" | "modelLevel">;
  method: string;
  input: unknown;
  units?: Record<string, string>;
  assumptions?: string[];
  limitations?: string[];
  warnings?: string[];
  now?: () => Date;
}

/** Construit les métadonnées obligatoires d'un calcul ; `status` et `durationMs` sont complétés par `finish`. */
export async function startMetadata(init: MetadataInit): Promise<CalculationMetadata> {
  const now = init.now ?? (() => new Date());
  return {
    calculationId: newCalculationId(),
    engine: init.engine.id,
    engineVersion: init.engine.version,
    method: init.method,
    modelLevel: init.engine.modelLevel,
    status: "running",
    inputHash: await sha256Hex(stableStringify(init.input)),
    units: init.units ?? {},
    assumptions: init.assumptions ?? [],
    limitations: init.limitations ?? [],
    warnings: init.warnings ?? [],
    createdAt: now().toISOString(),
    durationMs: 0,
  };
}

export function finishMetadata(meta: CalculationMetadata, status: CalculationStatus, startedAtMs: number, nowMs: number = Date.now()): CalculationMetadata {
  return { ...meta, status, durationMs: Math.max(0, Math.round(nowMs - startedAtMs)) };
}

/** Vérifie qu'aucun champ obligatoire n'a été omis (utile dans les tests des moteurs). */
export function isCompleteMetadata(meta: unknown): meta is CalculationMetadata {
  if (!meta || typeof meta !== "object") return false;
  const m = meta as Record<string, unknown>;
  const str = (k: string) => typeof m[k] === "string" && (m[k] as string).length > 0;
  return (
    str("calculationId") &&
    str("engine") &&
    str("engineVersion") &&
    str("method") &&
    ["L0", "L1", "L2", "L3", "L4"].includes(m.modelLevel as string) &&
    ["pending", "running", "completed", "cancelled", "error", "unsupported"].includes(m.status as string) &&
    str("inputHash") &&
    typeof m.units === "object" &&
    m.units !== null &&
    Array.isArray(m.assumptions) &&
    Array.isArray(m.limitations) &&
    Array.isArray(m.warnings) &&
    str("createdAt") &&
    typeof m.durationMs === "number"
  );
}

/* ---------------- Registre ---------------- */

export class EngineRegistry {
  private readonly engines = new Map<string, ScientificEngine<never, unknown>>();
  private readonly notes = new Map<string, string>();

  register<I, O>(engine: ScientificEngine<I, O>, note?: string): this {
    if (this.engines.has(engine.id)) throw new Error(`Moteur déjà enregistré : ${engine.id}`);
    this.engines.set(engine.id, engine as unknown as ScientificEngine<never, unknown>);
    if (note) this.notes.set(engine.id, note);
    return this;
  }

  get<I = unknown, O = unknown>(id: string): ScientificEngine<I, O> | null {
    return (this.engines.get(id) as unknown as ScientificEngine<I, O> | undefined) ?? null;
  }

  list(): ScientificEngine<never, unknown>[] {
    return [...this.engines.values()];
  }

  /** Manifestes avec disponibilité réelle (appelle `isAvailable()` de chaque moteur). */
  async manifests(): Promise<EngineManifest[]> {
    const out: EngineManifest[] = [];
    for (const e of this.engines.values()) {
      let available = false;
      try {
        available = await e.isAvailable();
      } catch {
        available = false;
      }
      const note = this.notes.get(e.id);
      out.push({ id: e.id, version: e.version, name: e.name, modelLevel: e.modelLevel, capabilities: [...e.capabilities], available, ...(note ? { note } : {}) });
    }
    return out;
  }

  async isAvailable(id: string): Promise<boolean> {
    const e = this.engines.get(id);
    if (!e) return false;
    try {
      return await e.isAvailable();
    } catch {
      return false;
    }
  }
}

/** Moteur déclaré mais non installé : toujours indisponible, `run` renvoie « non pris en charge » avec métadonnées complètes. */
export function plannedEngine(spec: { id: string; version: string; name: string; modelLevel: ModelLevel; capabilities: string[]; reason: string }): ScientificEngine<unknown, never> {
  return {
    id: spec.id,
    version: spec.version,
    name: spec.name,
    modelLevel: spec.modelLevel,
    capabilities: spec.capabilities,
    async isAvailable() {
      return false;
    },
    validateInput() {
      return { valid: false, issues: [{ code: "ENGINE_UNAVAILABLE", message: spec.reason, severity: "error" }] };
    },
    async run(input: unknown) {
      const started = Date.now();
      const meta = await startMetadata({ engine: spec, method: "none", input, limitations: [spec.reason] });
      return { ok: false, error: spec.reason, unsupported: true, metadata: finishMetadata(meta, "unsupported", started) };
    },
  };
}
