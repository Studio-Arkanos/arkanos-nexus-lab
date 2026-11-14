/** Historique de consultation (éléments et molécules), borné à 60 entrées. */
import { getDb, type HistoryEntry, type ProjectItemKind } from "./db";

const MAX_HISTORY = 60;

export const historyStore = {
  async record(kind: ProjectItemKind, ref: string, label: string): Promise<void> {
    try {
      const db = await getDb();
      await db.put("history", { id: `${kind}:${ref}`, kind, ref, label, viewedAt: new Date().toISOString() });
      const all = await db.getAllFromIndex("history", "by-viewed");
      if (all.length > MAX_HISTORY) {
        const toDelete = all.slice(0, all.length - MAX_HISTORY);
        const tx = db.transaction("history", "readwrite");
        await Promise.all([...toDelete.map((h) => tx.store.delete(h.id)), tx.done]);
      }
    } catch {
      /* l'historique est un confort : un échec ne doit pas bloquer la navigation */
    }
  },
  async recent(kind?: ProjectItemKind, limit = 8): Promise<HistoryEntry[]> {
    try {
      const db = await getDb();
      const all = await db.getAllFromIndex("history", "by-viewed");
      const sorted = all.reverse();
      const filtered = kind ? sorted.filter((h) => h.kind === kind) : sorted;
      return filtered.slice(0, limit);
    } catch {
      return [];
    }
  },
  async clear(): Promise<void> {
    const db = await getDb();
    await db.clear("history");
  },
};
