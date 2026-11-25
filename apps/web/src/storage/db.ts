/**
 * Base locale IndexedDB (via `idb`).
 * Magasins : projets, historique de consultation, préférences, cache PubChem daté (v3),
 * progression pédagogique Étude (v4).
 * Les données ne quittent jamais l'appareil.
 */
import type { CachedCompoundEntry } from "@nexus-lab/data-sources";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export const DB_NAME = "nexus-lab";
export const DB_VERSION = 4;

export type ProjectItemKind = "element" | "molecule";

export interface ProjectItem {
  id: string;
  kind: ProjectItemKind;
  ref: string;
  label: string;
  addedAt: string;
}

export interface ProjectEvent {
  at: string;
  action: "created" | "updated" | "item-added" | "item-removed" | "archived" | "unarchived" | "imported" | "duplicated";
  detail?: string;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  ownerId: string | null;
  syncedClientUpdatedAt: string | null;
  title: string;
  description: string;
  notes: string;
  items: ProjectItem[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  log: ProjectEvent[];
}

export interface HistoryEntry {
  id: string;
  kind: ProjectItemKind;
  ref: string;
  label: string;
  viewedAt: string;
}

export interface SettingEntry {
  key: string;
  value: unknown;
}

/**
 * Progression d'un élève sur une leçon d'Étude.
 *
 * Choix de conception : une entrée **par leçon**, pas par exercice. Un élève veut savoir « où j'en
 * suis dans cette leçon », pas consulter un journal de 40 lignes. Les réponses individuelles sont
 * conservées à l'intérieur (`attempts`), pour pouvoir expliquer une erreur plus tard sans changer de
 * modèle.
 */
export interface StudyProgressEntry {
  /** Identifiant de leçon (`lesson.id` du contenu pédagogique). */
  lessonId: string;
  /** Dernière section atteinte. */
  lastSectionId: string | null;
  /** Exercices réussis (au moins une réponse correcte). */
  solvedExerciseIds: string[];
  /** Nombre de tentatives par exercice — sert à proposer un indice après deux échecs. */
  attempts: Record<string, number>;
  /** Date ISO de la première ouverture. */
  startedAt: string;
  /** Date ISO de la dernière activité. */
  updatedAt: string;
  /** Leçon terminée par l'élève (tous les exercices réussis). */
  completed: boolean;
}

interface NexusDB extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { "by-updated": string };
  };
  history: {
    key: string;
    value: HistoryEntry;
    indexes: { "by-viewed": string };
  };
  settings: {
    key: string;
    value: SettingEntry;
  };
  pubchemCache: {
    key: string;
    value: CachedCompoundEntry;
    indexes: { "by-cachedAt": string; "by-query": string };
  };
  studyProgress: {
    key: string;
    value: StudyProgressEntry;
    indexes: { "by-updated": string };
  };
}

let dbPromise: Promise<IDBPDatabase<NexusDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<NexusDB>> {
  if (!dbPromise) {
    dbPromise = openDB<NexusDB>(DB_NAME, DB_VERSION, {
      async upgrade(db, oldVersion, _newVersion, tx) {
        if (!db.objectStoreNames.contains("projects")) {
          const s = db.createObjectStore("projects", { keyPath: "id" });
          s.createIndex("by-updated", "updatedAt");
        }
        if (!db.objectStoreNames.contains("history")) {
          const s = db.createObjectStore("history", { keyPath: "id" });
          s.createIndex("by-viewed", "viewedAt");
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
        if (oldVersion >= 1 && oldVersion < 2 && db.objectStoreNames.contains("projects")) {
          const store = tx.objectStore("projects");
          let cursor = await store.openCursor();
          while (cursor) {
            const value = cursor.value as Project;
            if (value.ownerId === undefined || value.syncedClientUpdatedAt === undefined) {
              await cursor.update({ ...value, ownerId: value.ownerId ?? null, syncedClientUpdatedAt: value.syncedClientUpdatedAt ?? null });
            }
            cursor = await cursor.continue();
          }
        }
        // v2 → v3 : cache daté des recherches PubChem optionnelles
        if (oldVersion < 3 && !db.objectStoreNames.contains("pubchemCache")) {
          const pc = db.createObjectStore("pubchemCache", { keyPath: "cacheKey" });
          pc.createIndex("by-cachedAt", "cachedAt");
          pc.createIndex("by-query", "queryNormalized");
        }
        // v3 → v4 : progression pédagogique. Migration **additive** : aucun magasin existant n'est
        // touché, aucune donnée n'est supprimée. Un appareil qui n'ouvre jamais Étude ne voit
        // simplement pas ce magasin se remplir.
        if (oldVersion < 4 && !db.objectStoreNames.contains("studyProgress")) {
          const sp = db.createObjectStore("studyProgress", { keyPath: "lessonId" });
          sp.createIndex("by-updated", "updatedAt");
        }
      },
    });
  }
  return dbPromise;
}

export function resetDbForTests(): void {
  dbPromise = null;
}

export function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined";
  } catch {
    return false;
  }
}

export function isQuotaError(e: unknown): boolean {
  return (
    (typeof DOMException !== "undefined" && e instanceof DOMException && e.name === "QuotaExceededError") ||
    (e instanceof Error && /quota/i.test(e.name + e.message))
  );
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
