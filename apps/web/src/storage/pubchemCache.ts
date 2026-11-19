import { InMemoryCompoundCache, type CachedCompoundEntry, type CompoundCacheStore } from "@nexus-lab/data-sources";
import { getDb, isIndexedDbAvailable } from "./db";

const memoryFallback = new InMemoryCompoundCache();

/** Store de cache local daté pour PubChem, persisté dans IndexedDB (ou mémoire si indisponible). */
export const pubchemCacheStore: CompoundCacheStore = {
  async getByKey(cacheKey: string): Promise<CachedCompoundEntry | null> {
    if (!isIndexedDbAvailable()) return memoryFallback.getByKey(cacheKey);
    try {
      const db = await getDb();
      return (await db.get("pubchemCache", cacheKey)) ?? null;
    } catch {
      return memoryFallback.getByKey(cacheKey);
    }
  },
  async getByQuery(queryNormalized: string): Promise<CachedCompoundEntry | null> {
    if (!isIndexedDbAvailable()) return memoryFallback.getByQuery(queryNormalized);
    try {
      const db = await getDb();
      const byQuery = await db.getFromIndex("pubchemCache", "by-query", queryNormalized);
      if (byQuery) return byQuery;
      if (/^\d+$/.test(queryNormalized)) {
        const byCid = await db.get("pubchemCache", `cid:${queryNormalized}`);
        if (byCid) return byCid;
      }
      return null;
    } catch {
      return memoryFallback.getByQuery(queryNormalized);
    }
  },
  async put(entry: CachedCompoundEntry): Promise<void> {
    if (!isIndexedDbAvailable()) {
      await memoryFallback.put(entry);
      return;
    }
    try {
      const db = await getDb();
      await db.put("pubchemCache", entry);
    } catch {
      await memoryFallback.put(entry);
    }
  },
  async list(): Promise<CachedCompoundEntry[]> {
    if (!isIndexedDbAvailable()) return memoryFallback.list();
    try {
      const db = await getDb();
      const all = await db.getAll("pubchemCache");
      return all.sort((a, b) => b.cachedAt.localeCompare(a.cachedAt));
    } catch {
      return memoryFallback.list();
    }
  },
  async delete(cacheKey: string): Promise<void> {
    if (!isIndexedDbAvailable()) {
      await memoryFallback.delete?.(cacheKey);
      return;
    }
    try {
      const db = await getDb();
      await db.delete("pubchemCache", cacheKey);
    } catch {
      await memoryFallback.delete?.(cacheKey);
    }
  },
};
