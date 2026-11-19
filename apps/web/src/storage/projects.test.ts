import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { resetDbForTests } from "./db";
import { exportProject, importProject, projectStore, projectToMarkdown, sanitizeText, validateProjectImport } from "./projects";

const refs = {
  elementExists: (ref: string) => Number(ref) >= 1 && Number(ref) <= 118,
  moleculeExists: (ref: string) => ["eau", "aspirine"].includes(ref),
};

describe("projectStore (IndexedDB)", () => {
  beforeEach(() => {
    // base neuve à chaque test
    globalThis.indexedDB = new IDBFactory();
    resetDbForTests();
  });

  it("crée, relit et met à jour un projet", async () => {
    const c = await projectStore.create({ title: "  Test  ", description: "d" });
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(c.value.title).toBe("Test");
    const got = await projectStore.get(c.value.id);
    expect(got?.description).toBe("d");
    const u = await projectStore.update(c.value.id, { notes: "n" });
    expect(u.ok && u.value.notes).toBe("n");
    expect(u.ok && u.value.log.length).toBe(2);
  });

  it("persiste entre deux ouvertures de la base", async () => {
    const c = await projectStore.create({ title: "Persist" });
    expect(c.ok).toBe(true);
    resetDbForTests(); // simule un rechargement de l'application (même IDBFactory)
    const list = await projectStore.list();
    expect(list.map((p) => p.title)).toContain("Persist");
  });

  it("ajoute et retire des éléments sans doublon", async () => {
    const c = await projectStore.create({ title: "Items" });
    if (!c.ok) throw new Error();
    const a = await projectStore.addItem(c.value.id, { kind: "element", ref: "26", label: "Fer" });
    expect(a.ok).toBe(true);
    const dup = await projectStore.addItem(c.value.id, { kind: "element", ref: "26", label: "Fer" });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toBe("DUPLICATE");
    const p = await projectStore.get(c.value.id);
    const itemId = p!.items[0]!.id;
    const r = await projectStore.removeItem(c.value.id, itemId);
    expect(r.ok && r.value.items).toHaveLength(0);
  });

  it("archive, duplique, supprime", async () => {
    const c = await projectStore.create({ title: "A" });
    if (!c.ok) throw new Error();
    await projectStore.setArchived(c.value.id, true);
    expect(await projectStore.list()).toHaveLength(0);
    expect(await projectStore.list(true)).toHaveLength(1);
    const d = await projectStore.duplicate(c.value.id);
    expect(d.ok && d.value.title).toBe("A (copie)");
    expect(d.ok && d.value.archived).toBe(false);
    await projectStore.remove(c.value.id);
    expect(await projectStore.list(true)).toHaveLength(1);
  });

  it("exporte puis importe avec validation", async () => {
    const c = await projectStore.create({ title: "Export", notes: "x" });
    if (!c.ok) throw new Error();
    await projectStore.addItem(c.value.id, { kind: "molecule", ref: "eau", label: "Eau" });
    await projectStore.addItem(c.value.id, { kind: "element", ref: "1", label: "Hydrogène" });
    const p = (await projectStore.get(c.value.id))!;
    const doc = exportProject(p, "0.1.0");
    // on corrompt un élément pour vérifier qu'il est écarté
    const tampered = JSON.parse(JSON.stringify(doc));
    tampered.project.items.push({ kind: "molecule", ref: "inconnue", label: "?" });
    tampered.project.items.push({ kind: "script", ref: "<script>", label: "x" });
    const imp = await importProject(tampered, refs);
    expect(imp.ok).toBe(true);
    if (imp.ok) {
      expect(imp.value.droppedItems).toBe(2);
      expect(imp.value.project.items).toHaveLength(2);
      expect(imp.value.project.id).not.toBe(p.id);
    }
    expect((await projectStore.list()).length).toBe(2);
  });

  it("refuse les fichiers invalides", () => {
    expect(validateProjectImport(null, refs).ok).toBe(false);
    expect(validateProjectImport({ format: "autre" }, refs).ok).toBe(false);
    expect(validateProjectImport({ format: "nexus-lab.project", schemaVersion: 2, project: {} }, refs).ok).toBe(false);
    expect(validateProjectImport({ format: "nexus-lab.project", schemaVersion: 1, project: { title: "" } }, refs).ok).toBe(false);
  });

  it("neutralise les caractères de contrôle et borne la longueur", () => {
    expect(sanitizeText("a\u0000b\u0007c", 10)).toBe("abc");
    expect(sanitizeText("x".repeat(20), 5)).toBe("xxxxx");
    expect(sanitizeText(42, 5)).toBe("");
  });

  it("génère un rapport Markdown", async () => {
    const c = await projectStore.create({ title: "Rapport | test", description: "desc" });
    if (!c.ok) throw new Error();
    await projectStore.addItem(c.value.id, { kind: "element", ref: "8", label: "Oxy|gène" });
    const md = projectToMarkdown((await projectStore.get(c.value.id))!, "0.1.0");
    expect(md).toContain("# Rapport | test");
    expect(md).toContain("Oxy\\|gène");
    expect(md).toContain("## Historique");
  });
});

describe("migration IndexedDB v1 → v2 (ONE ID)", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    resetDbForTests();
  });

  it("conserve les projets existants et les marque non rattachés", async () => {
    // Base v1 créée « à l'ancienne », avec un projet sans champs ONE ID.
    const req = indexedDB.open("nexus-lab", 1);
    await new Promise<void>((resolve, reject) => {
      req.onupgradeneeded = () => {
        const db = req.result;
        const s = db.createObjectStore("projects", { keyPath: "id" });
        s.createIndex("by-updated", "updatedAt");
        const h = db.createObjectStore("history", { keyPath: "id" });
        h.createIndex("by-viewed", "viewedAt");
        db.createObjectStore("settings", { keyPath: "key" });
      };
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    const db1 = req.result;
    await new Promise<void>((resolve, reject) => {
      const tx = db1.transaction("projects", "readwrite");
      tx.objectStore("projects").put({
        schemaVersion: 1, id: "ancien", title: "Ancien projet", description: "", notes: "",
        items: [], archived: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", log: [],
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db1.close();
    resetDbForTests();
    const list = await projectStore.list(true);
    const old = list.find((p) => p.id === "ancien");
    expect(old?.title).toBe("Ancien projet");
    expect(old?.ownerId).toBeNull();
    expect(old?.syncedClientUpdatedAt).toBeNull();
  });

  it("gère le store pubchemCache en v3 (ajout, lecture, liste, suppression)", async () => {
    const { pubchemCacheStore } = await import("./pubchemCache");
    await pubchemCacheStore.put({
      cacheKey: "cid:702",
      cid: 702,
      queryNormalized: "ethanol",
      cachedAt: new Date().toISOString(),
      record: {
        cid: 702,
        title: "Ethanol",
        iupacName: "ethanol",
        formula: "C2H6O",
        molecularWeight: 46.07,
        exactMass: 46.04186,
        monoisotopicMass: 46.04186,
        smiles: "CCO",
        inchi: "InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3",
        inchikey: "LFQSCWFLJHTTHZ-UHFFFAOYSA-N",
        charge: 0,
        xlogp: -0.3,
        tpsa: 20.2,
        hBondDonorCount: 1,
        hBondAcceptorCount: 1,
        rotatableBondCount: 0,
        heavyAtomCount: 3,
        sdf2d: null,
        provenance: {
          id: "pubchem-live",
          provider: "PubChem",
          retrievedAt: new Date().toISOString(),
          url: "https://pubchem.ncbi.nlm.nih.gov/compound/702",
        },
      },
    });
    const byKey = await pubchemCacheStore.getByKey("cid:702");
    expect(byKey?.cid).toBe(702);
    const byQuery = await pubchemCacheStore.getByQuery("ethanol");
    expect(byQuery?.record.formula).toBe("C2H6O");
    const items = await pubchemCacheStore.list();
    expect(items).toHaveLength(1);
    await pubchemCacheStore.delete?.("cid:702");
    expect(await pubchemCacheStore.list()).toHaveLength(0);
  });
});
