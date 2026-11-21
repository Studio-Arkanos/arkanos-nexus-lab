/** Préférences utilisateur (locales, sans compte). */
import { getDb } from "./db";

export type PerformanceProfileSetting = "auto" | "essential" | "standard" | "advanced";

export interface Preferences {
  welcomeName: string;
  reduceMotion: boolean;
  fontScale: "normal" | "large" | "xlarge";
  /** `auto` : grille sur écran large, liste sur téléphone (aucun défilement horizontal imposé). */
  elementsView: "auto" | "grid" | "list";
  moleculeStyle: "stick" | "sphere" | "line";
  locale: "fr" | "en";
  /** Profil de performance (cahier des charges §12.2) : `auto` = recommandé d'après les capacités détectées. */
  performanceProfile: PerformanceProfileSetting;
  /**
   * Mode Étude (0.13) : simplifie toute l'interface pour un public scolaire ou non spécialiste.
   * Désactivé par défaut — un utilisateur qui vient chercher un outil ne doit pas être ralenti.
   */
  studyMode: boolean;
  /**
   * Niveau de lecture retenu pour les parcours guidés et les explications.
   * `null` = pas encore choisi : la page des parcours propose le choix au premier passage.
   */
  studyLevel: "college" | "lycee" | "adulte" | null;
}

export const DEFAULT_PREFERENCES: Preferences = {
  welcomeName: "",
  reduceMotion: false,
  fontScale: "normal",
  elementsView: "auto",
  moleculeStyle: "stick",
  locale: "fr",
  performanceProfile: "auto",
  studyMode: false,
  studyLevel: null,
};

const ALLOWED: { [K in keyof Preferences]?: readonly Preferences[K][] } = {
  fontScale: ["normal", "large", "xlarge"],
  elementsView: ["auto", "grid", "list"],
  moleculeStyle: ["stick", "sphere", "line"],
  locale: ["fr", "en"],
  performanceProfile: ["auto", "essential", "standard", "advanced"],
  studyLevel: ["college", "lycee", "adulte"],
};

/** Fusionne une valeur stockée (éventuellement ancienne ou corrompue) avec les valeurs par défaut, en validant chaque champ. */
export function normalizePreferences(raw: unknown): Preferences {
  const out: Preferences = { ...DEFAULT_PREFERENCES };
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.welcomeName === "string") out.welcomeName = r.welcomeName.slice(0, 60);
  if (typeof r.reduceMotion === "boolean") out.reduceMotion = r.reduceMotion;
  if (typeof r.studyMode === "boolean") out.studyMode = r.studyMode;
  for (const key of Object.keys(ALLOWED) as Array<keyof typeof ALLOWED>) {
    const allowed = ALLOWED[key] as readonly string[] | undefined;
    const v = r[key];
    if (allowed && typeof v === "string" && allowed.includes(v)) (out as unknown as Record<string, unknown>)[key] = v;
  }
  return out;
}

const KEY = "preferences";

export const settingsStore = {
  async load(): Promise<Preferences> {
    try {
      const db = await getDb();
      const row = await db.get("settings", KEY);
      return normalizePreferences(row?.value);
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  },
  async save(prefs: Preferences): Promise<void> {
    const db = await getDb();
    await db.put("settings", { key: KEY, value: prefs });
  },
};

export function applyPreferencesToDocument(p: Preferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.reduceMotion = p.reduceMotion ? "true" : "false";
  root.dataset.fontScale = p.fontScale;
}

/** Estimation du stockage (API Storage ; indisponible sur certains navigateurs). */
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
    const e = await navigator.storage.estimate();
    if (e.usage === undefined || e.quota === undefined) return null;
    return { usage: e.usage, quota: e.quota };
  } catch {
    return null;
  }
}

/** Vide les caches applicatifs (Cache Storage + enregistrements Service Worker) sans toucher aux projets. */
export async function clearAppCaches(): Promise<number> {
  let count = 0;
  if (typeof caches !== "undefined") {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    count += keys.length;
  }
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
    await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
  }
  return count;
}
