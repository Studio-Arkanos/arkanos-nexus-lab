/**
 * MoleculeRepository — bibliothèque initiale embarquée.
 *
 * - L'index (léger) est chargé avec l'application.
 * - Chaque fiche complète (avec SDF 2D/3D) est chargée à la demande via un
 *   import dynamique : elle devient alors disponible hors ligne (pré-cache PWA).
 *
 * Entrées : identifiant (slug) ou requête texte.
 * Sorties : MoleculeSummary / MoleculeRecord ; null si absent.
 * Erreurs : échec de chargement d'une fiche (réseau/cache) → Result explicite.
 */
import indexJson from "@data/reference-compounds/index.json";
import { normalize } from "./elementRepository";
import { fail, ok, type MoleculeIndex, type MoleculeRecord, type MoleculeSummary, type Result } from "@nexus-lab/domain";

const index = indexJson as unknown as MoleculeIndex;

const recordLoaders = import.meta.glob<{ default: MoleculeRecord }>("@data/reference-compounds/records/*.json");

const cache = new Map<string, MoleculeRecord>();

export const moleculeRepository = {
  index,
  all(): MoleculeSummary[] {
    return index.molecules;
  },
  categories(): string[] {
    return Array.from(new Set(index.molecules.map((m) => m.category)));
  },
  summary(id: string): MoleculeSummary | null {
    return index.molecules.find((m) => m.id === id) ?? null;
  },
  async record(id: string): Promise<Result<MoleculeRecord>> {
    const cached = cache.get(id);
    if (cached) return ok(cached);
    const key = Object.keys(recordLoaders).find((k) => k.endsWith(`/records/${id}.json`));
    if (!key) return fail("Molécule absente de la bibliothèque locale.");
    const loader = recordLoaders[key];
    if (!loader) return fail("Chargeur introuvable.");
    try {
      const mod = await loader();
      const rec = mod.default;
      if (!rec || rec.id !== id) return fail("Fiche corrompue (identifiant incohérent).");
      cache.set(id, rec);
      return ok(rec);
    } catch (e) {
      return fail(`Impossible de charger la fiche (${e instanceof Error ? e.message : "erreur inconnue"}).`);
    }
  },
  /** Recherche locale : nom FR/EN/IUPAC, formule, InChIKey, CID. */
  search(query: string, category?: string | null): MoleculeSummary[] {
    const q = normalize(query);
    let list = index.molecules;
    if (category) list = list.filter((m) => m.category === category);
    if (!q) return list;
    const compact = q.replace(/\s+/g, "");
    return list.filter((m) => {
      if (String(m.cid) === compact) return true;
      if (m.inchikey && normalize(m.inchikey) === compact) return true;
      if (m.formula && normalize(m.formula) === compact) return true;
      return (
        normalize(m.nameFr).includes(q) ||
        (m.title ? normalize(m.title).includes(q) : false) ||
        (m.iupacName ? normalize(m.iupacName).includes(q) : false) ||
        (m.formula ? normalize(m.formula).includes(compact) : false)
      );
    });
  },
};
