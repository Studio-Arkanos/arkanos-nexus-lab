/** Préférences utilisateur (locales, sans compte). */
import { getDb } from "./db";

export interface Preferences {
  welcomeName: string;
  reduceMotion: boolean;
  fontScale: "normal" | "large" | "xlarge";
  elementsView: "grid" | "list";
  moleculeStyle: "stick" | "sphere" | "line";
  locale: "fr" | "en";
}

export const DEFAULT_PREFERENCES: Preferences = {
  welcomeName: "",
  reduceMotion: false,
  fontScale: "normal",
  elementsView: "grid",
  moleculeStyle: "stick",
  locale: "fr",
};

const KEY = "preferences";

export const settingsStore = {
  async load(): Promise<Preferences> {
    try {
      const db = await getDb();
      const row = await db.get("settings", KEY);
      if (!row || typeof row.value !== "object" || !row.value) return { ...DEFAULT_PREFERENCES };
      return { ...DEFAULT_PREFERENCES, ...(row.value as Partial<Preferences>) };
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

/** Vide les caches applicatifs (service worker / Cache Storage) sans toucher aux projets. */
export async function clearAppCaches(): Promise<number> {
  if (typeof caches === "undefined") return 0;
  const keys = await caches.keys();
  await Promise.all(keys.map((k) => caches.delete(k)));
  return keys.length;
}
