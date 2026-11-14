import { fr, type Dictionary } from "./fr";

/**
 * Couche i18n minimale, sans dépendance.
 * - `fr` est la langue de référence et la seule complète dans cette version.
 * - `en` est prévu : le mécanisme de repli (fallback) vers `fr` est déjà en place.
 */
export type Locale = "fr" | "en";

const dictionaries: Record<Locale, Partial<Dictionary>> = {
  fr,
  en: {}, // volontairement vide : affiché comme « non disponible » dans les paramètres
};

export const AVAILABLE_LOCALES: Array<{ code: Locale; label: string; complete: boolean }> = [
  { code: "fr", label: "Français", complete: true },
  { code: "en", label: "English", complete: false },
];

let currentLocale: Locale = "fr";

export function setLocale(locale: Locale): void {
  currentLocale = locale;
  if (typeof document !== "undefined") document.documentElement.lang = locale;
}

export function getLocale(): Locale {
  return currentLocale;
}

/** Accès typé au dictionnaire courant (repli automatique sur le français). */
export function useDict(): Dictionary {
  const d = dictionaries[currentLocale];
  if (currentLocale === "fr") return fr;
  return deepMerge(fr, d) as Dictionary;
}

function deepMerge<T extends object>(base: T, override: Partial<T>): T {
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(override)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = v && typeof v === "object" && !Array.isArray(v) && b && typeof b === "object"
      ? deepMerge(b as object, v as object)
      : v;
  }
  return out as T;
}

/** Formatage localisé des nombres (séparateurs, décimales maximales). */
export function fmtNumber(value: number, maxFractionDigits = 4): string {
  return new Intl.NumberFormat(currentLocale === "fr" ? "fr-FR" : "en-GB", {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(currentLocale === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

export function fmtBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  const units = ["o", "Kio", "Mio", "Gio"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${fmtNumber(v, i === 0 ? 0 : 1)} ${units[i]}`;
}
