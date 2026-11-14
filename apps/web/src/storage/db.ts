/**
 * Base locale IndexedDB (via `idb`).
 * Magasins : projets, historique de consultation, préférences.
 * Les données ne quittent jamais l'appareil.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export const DB_NAME = "nexus-lab";
export const DB_VERSION = 1;

export type ProjectItemKind = "element" | "molecule";

export interface ProjectItem {
  id: string;
  kind: ProjectItemKind;
  ref: string; // numéro atomique (string) ou identifiant de molécule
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
  id: string; // `${kind}:${ref}`
  kind: ProjectItemKind;
  ref: string;
  label: string;
  viewedAt: string;
}

export interface SettingEntry {
  key: string;
  value: unknown;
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
}

let dbPromise: Promise<IDBPDatabase<NexusDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<NexusDB>> {
  if (!dbPromise) {
    dbPromise = openDB<NexusDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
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
      },
    });
  }
  return dbPromise;
}

/** Pour les tests : réinitialise la connexion (après suppression de la base). */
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
