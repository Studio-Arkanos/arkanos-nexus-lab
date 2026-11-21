/**
 * Journal local des simulations et exercices enregistrés (Virtual Lab & Reaction Engine).
 * Stocké dans le magasin `settings` d'IndexedDB (clé `lab_reports_v1`), borné à 25 entrées,
 * sans modifier la version du schéma IndexedDB existant.
 */
import { getDb, uid } from "./db";

const STORAGE_KEY = "lab_reports_v1";
const MAX_REPORTS = 25;

export interface SavedLabReport {
  id: string;
  kind: "reaction" | "virtual-lab" | "materials" | "biolab" | "assistant" | "physics";
  title: string;
  summary: string;
  observations: string;
  engineId: string;
  engineVersion: string;
  createdAt: string;
}

export const labReportsStore = {
  async list(): Promise<SavedLabReport[]> {
    try {
      const db = await getDb();
      const entry = await db.get("settings", STORAGE_KEY);
      if (!entry || !Array.isArray(entry.value)) return [];
      return entry.value as SavedLabReport[];
    } catch {
      return [];
    }
  },

  async save(input: Omit<SavedLabReport, "id" | "createdAt">): Promise<SavedLabReport | null> {
    try {
      const existing = await this.list();
      const report: SavedLabReport = {
        ...input,
        id: uid(),
        createdAt: new Date().toISOString(),
      };
      const next = [report, ...existing].slice(0, MAX_REPORTS);
      const db = await getDb();
      await db.put("settings", { key: STORAGE_KEY, value: next });
      return report;
    } catch {
      return null;
    }
  },

  async remove(id: string): Promise<void> {
    try {
      const existing = await this.list();
      const next = existing.filter((r) => r.id !== id);
      const db = await getDb();
      await db.put("settings", { key: STORAGE_KEY, value: next });
    } catch {
      /* silencieux */
    }
  },

  async clear(): Promise<void> {
    try {
      const db = await getDb();
      await db.delete("settings", STORAGE_KEY);
    } catch {
      /* silencieux */
    }
  },
};
