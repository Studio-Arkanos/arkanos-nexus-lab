/**
 * Projets — CRUD local, export/import validé, rapports.
 * Toutes les écritures renvoient un Result explicite (y compris les erreurs de quota).
 */
import { fail, ok, type Result } from "@nexus-lab/domain";
import { getDb, isQuotaError, uid, type Project, type ProjectEvent, type ProjectItem, type ProjectItemKind } from "./db";

const MAX_TITLE = 200;
const MAX_DESC = 4000;
const MAX_NOTES = 50_000;
const MAX_ITEMS = 500;
const MAX_LOG = 100;

const nowIso = () => new Date().toISOString();

/** Supprime les caractères de contrôle, borne la longueur. Le rendu reste texte brut (React). */
export function sanitizeText(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, max);
}

function pushLog(p: Project, ev: ProjectEvent): void {
  p.log.push(ev);
  if (p.log.length > MAX_LOG) p.log.splice(0, p.log.length - MAX_LOG);
}

async function write(p: Project): Promise<Result<Project>> {
  try {
    const db = await getDb();
    await db.put("projects", p);
    return ok(p);
  } catch (e) {
    if (isQuotaError(e)) return fail("QUOTA");
    return fail(e instanceof Error ? e.message : "Écriture impossible.");
  }
}

export const projectStore = {
  async list(includeArchived = false): Promise<Project[]> {
    const db = await getDb();
    const all = await db.getAllFromIndex("projects", "by-updated");
    const sorted = all.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    return includeArchived ? sorted : sorted.filter((p) => !p.archived);
  },

  async get(id: string): Promise<Project | null> {
    const db = await getDb();
    return (await db.get("projects", id)) ?? null;
  },

  async create(input: { title: string; description?: string; notes?: string }): Promise<Result<Project>> {
    const t = nowIso();
    const p: Project = {
      schemaVersion: 1,
      id: uid(),
      ownerId: null,
      syncedClientUpdatedAt: null,
      title: sanitizeText(input.title, MAX_TITLE).trim() || "Projet sans titre",
      description: sanitizeText(input.description ?? "", MAX_DESC),
      notes: sanitizeText(input.notes ?? "", MAX_NOTES),
      items: [],
      archived: false,
      createdAt: t,
      updatedAt: t,
      log: [{ at: t, action: "created" }],
    };
    return write(p);
  },

  async update(
    id: string,
    patch: Partial<Pick<Project, "title" | "description" | "notes">>,
  ): Promise<Result<Project>> {
    const p = await this.get(id);
    if (!p) return fail("Projet introuvable.");
    if (patch.title !== undefined) p.title = sanitizeText(patch.title, MAX_TITLE).trim() || p.title;
    if (patch.description !== undefined) p.description = sanitizeText(patch.description, MAX_DESC);
    if (patch.notes !== undefined) p.notes = sanitizeText(patch.notes, MAX_NOTES);
    p.updatedAt = nowIso();
    pushLog(p, { at: p.updatedAt, action: "updated" });
    return write(p);
  },

  async addItem(id: string, item: { kind: ProjectItemKind; ref: string; label: string }): Promise<Result<Project>> {
    const p = await this.get(id);
    if (!p) return fail("Projet introuvable.");
    if (p.items.some((i) => i.kind === item.kind && i.ref === item.ref)) return fail("DUPLICATE");
    if (p.items.length >= MAX_ITEMS) return fail(`Limite de ${MAX_ITEMS} éléments atteinte.`);
    const t = nowIso();
    const it: ProjectItem = {
      id: uid(),
      kind: item.kind,
      ref: sanitizeText(item.ref, 100),
      label: sanitizeText(item.label, 200),
      addedAt: t,
    };
    p.items.push(it);
    p.updatedAt = t;
    pushLog(p, { at: t, action: "item-added", detail: `${it.kind}:${it.label}` });
    return write(p);
  },

  async removeItem(id: string, itemId: string): Promise<Result<Project>> {
    const p = await this.get(id);
    if (!p) return fail("Projet introuvable.");
    const it = p.items.find((i) => i.id === itemId);
    p.items = p.items.filter((i) => i.id !== itemId);
    p.updatedAt = nowIso();
    pushLog(p, { at: p.updatedAt, action: "item-removed", detail: it ? `${it.kind}:${it.label}` : undefined });
    return write(p);
  },

  async setArchived(id: string, archived: boolean): Promise<Result<Project>> {
    const p = await this.get(id);
    if (!p) return fail("Projet introuvable.");
    p.archived = archived;
    p.updatedAt = nowIso();
    pushLog(p, { at: p.updatedAt, action: archived ? "archived" : "unarchived" });
    return write(p);
  },

  async duplicate(id: string): Promise<Result<Project>> {
    const p = await this.get(id);
    if (!p) return fail("Projet introuvable.");
    const t = nowIso();
    const copy: Project = {
      ...p,
      id: uid(),
      ownerId: null,
      syncedClientUpdatedAt: null,
      title: `${p.title} (copie)`.slice(0, MAX_TITLE),
      items: p.items.map((i) => ({ ...i, id: uid() })),
      archived: false,
      createdAt: t,
      updatedAt: t,
      log: [{ at: t, action: "duplicated", detail: p.id }],
    };
    return write(copy);
  },

  async remove(id: string): Promise<Result<void>> {
    try {
      const db = await getDb();
      await db.delete("projects", id);
      return ok(undefined);
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Suppression impossible.");
    }
  },

  async removeAll(): Promise<Result<void>> {
    try {
      const db = await getDb();
      await db.clear("projects");
      return ok(undefined);
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Suppression impossible.");
    }
  },

  /** Enregistre un projet distant (synchronisation) tel quel, sans journal local. */
  async upsertRemote(p: Project): Promise<Result<Project>> {
    return write(p);
  },

  /** Marque un projet comme synchronisé pour un propriétaire donné. */
  async markSynced(id: string, ownerId: string, clientUpdatedAt: string): Promise<void> {
    const p = await this.get(id);
    if (!p) return;
    p.ownerId = ownerId;
    p.syncedClientUpdatedAt = clientUpdatedAt;
    await write(p);
  },

  async search(query: string, includeArchived = false): Promise<Project[]> {
    const q = query.trim().toLowerCase();
    const list = await this.list(includeArchived);
    if (!q) return list;
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        p.items.some((i) => i.label.toLowerCase().includes(q)),
    );
  },
};

/* ---------------- Export / import ---------------- */

export const PROJECT_EXPORT_FORMAT = "nexus-lab.project";

export interface ProjectExport {
  format: typeof PROJECT_EXPORT_FORMAT;
  schemaVersion: 1;
  exportedAt: string;
  app: { name: string; version: string };
  project: Project;
}

export function exportProject(p: Project, appVersion: string): ProjectExport {
  return {
    format: PROJECT_EXPORT_FORMAT,
    schemaVersion: 1,
    exportedAt: nowIso(),
    app: { name: "NEXUS LAB", version: appVersion },
    project: p,
  };
}

export interface ImportValidation {
  project: Project;
  droppedItems: number;
}

/**
 * Validation stricte d'un export : structure, types, bornes, références connues.
 * Les champs inconnus sont ignorés ; les éléments de contenu invalides sont écartés
 * et comptés. Le fichier n'est jamais exécuté ni interprété autrement que comme JSON.
 */
export function validateProjectImport(
  raw: unknown,
  knownRefs: { elementExists: (ref: string) => boolean; moleculeExists: (ref: string) => boolean },
): Result<ImportValidation> {
  if (!raw || typeof raw !== "object") return fail("Le fichier n'est pas un objet JSON.");
  const doc = raw as Record<string, unknown>;
  if (doc.format !== PROJECT_EXPORT_FORMAT) return fail("Format non reconnu (attendu : nexus-lab.project).");
  if (doc.schemaVersion !== 1) return fail("Version de schéma non prise en charge.");
  const src = doc.project;
  if (!src || typeof src !== "object") return fail("Projet absent du fichier.");
  const s = src as Record<string, unknown>;
  const title = sanitizeText(s.title, MAX_TITLE).trim();
  if (!title) return fail("Titre de projet manquant.");
  const itemsRaw = Array.isArray(s.items) ? s.items : [];
  let dropped = 0;
  const items: ProjectItem[] = [];
  for (const it of itemsRaw.slice(0, MAX_ITEMS)) {
    if (!it || typeof it !== "object") {
      dropped++;
      continue;
    }
    const o = it as Record<string, unknown>;
    const kind = o.kind;
    const ref = sanitizeText(o.ref, 100);
    if (kind !== "element" && kind !== "molecule") {
      dropped++;
      continue;
    }
    const exists = kind === "element" ? knownRefs.elementExists(ref) : knownRefs.moleculeExists(ref);
    if (!exists) {
      dropped++;
      continue;
    }
    items.push({
      id: uid(),
      kind,
      ref,
      label: sanitizeText(o.label, 200) || ref,
      addedAt: isIso(o.addedAt) ? (o.addedAt as string) : nowIso(),
    });
  }
  dropped += Math.max(0, itemsRaw.length - MAX_ITEMS);
  const t = nowIso();
  const project: Project = {
    schemaVersion: 1,
    id: uid(),
    ownerId: null,
    syncedClientUpdatedAt: null,
    title,
    description: sanitizeText(s.description, MAX_DESC),
    notes: sanitizeText(s.notes, MAX_NOTES),
    items,
    archived: false,
    createdAt: isIso(s.createdAt) ? (s.createdAt as string) : t,
    updatedAt: t,
    log: [{ at: t, action: "imported", detail: typeof s.id === "string" ? sanitizeText(s.id, 80) : undefined }],
  };
  return ok({ project, droppedItems: dropped });
}

function isIso(v: unknown): boolean {
  return typeof v === "string" && !Number.isNaN(Date.parse(v));
}

export async function importProject(
  raw: unknown,
  knownRefs: Parameters<typeof validateProjectImport>[1],
): Promise<Result<ImportValidation>> {
  const v = validateProjectImport(raw, knownRefs);
  if (!v.ok) return v;
  const w = await write(v.value.project);
  if (!w.ok) return w;
  return ok(v.value);
}

/* ---------------- Sauvegarde groupée (tous les projets) ---------------- */

export const PROJECT_BUNDLE_FORMAT = "nexus-lab.projects-bundle";

export interface ProjectBundle {
  format: typeof PROJECT_BUNDLE_FORMAT;
  schemaVersion: 1;
  exportedAt: string;
  app: { name: string; version: string };
  projects: ProjectExport[];
}

export function exportProjectBundle(list: Project[], appVersion: string): ProjectBundle {
  return {
    format: PROJECT_BUNDLE_FORMAT,
    schemaVersion: 1,
    exportedAt: nowIso(),
    app: { name: "NEXUS LAB", version: appVersion },
    projects: list.map((p) => exportProject(p, appVersion)),
  };
}

export interface BundleImportResult {
  imported: number;
  droppedItems: number;
  errors: string[];
}

/**
 * Importe un fichier unique (`nexus-lab.project`) ou une sauvegarde groupée
 * (`nexus-lab.projects-bundle`, au plus 200 projets). Chaque projet est validé
 * individuellement ; les projets invalides sont ignorés et listés dans `errors`.
 */
export async function importProjectFile(
  raw: unknown,
  knownRefs: Parameters<typeof validateProjectImport>[1],
): Promise<Result<BundleImportResult>> {
  if (!raw || typeof raw !== "object") return fail("Le fichier n'est pas un objet JSON.");
  const doc = raw as Record<string, unknown>;
  if (doc.format === PROJECT_BUNDLE_FORMAT) {
    if (doc.schemaVersion !== 1) return fail("Version de schéma non prise en charge.");
    if (!Array.isArray(doc.projects)) return fail("Sauvegarde groupée invalide : liste de projets absente.");
    if (doc.projects.length > 200) return fail("Sauvegarde groupée trop volumineuse (maximum 200 projets).");
    const out: BundleImportResult = { imported: 0, droppedItems: 0, errors: [] };
    for (const [i, entry] of doc.projects.entries()) {
      const r = await importProject(entry, knownRefs);
      if (r.ok) {
        out.imported += 1;
        out.droppedItems += r.value.droppedItems;
      } else out.errors.push(`#${i + 1} : ${r.error}`);
    }
    if (out.imported === 0 && out.errors.length > 0) return fail(out.errors.join(" ; "));
    return ok(out);
  }
  const r = await importProject(raw, knownRefs);
  if (!r.ok) return r;
  return ok({ imported: 1, droppedItems: r.value.droppedItems, errors: [] });
}

/** Rapport Markdown (texte brut, échappement minimal des barres de tableau). */
export function projectToMarkdown(p: Project, appVersion: string): string {
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const lines: string[] = [];
  lines.push(`# ${p.title}`);
  lines.push("");
  lines.push(`*Rapport généré par NEXUS LAB ${appVersion} le ${nowIso()}*`);
  lines.push("");
  if (p.description) {
    lines.push("## Description");
    lines.push("");
    lines.push(p.description);
    lines.push("");
  }
  lines.push("## Contenu");
  lines.push("");
  if (p.items.length === 0) {
    lines.push("_Aucun élément._");
  } else {
    lines.push("| Type | Référence | Libellé | Ajouté le |");
    lines.push("|---|---|---|---|");
    for (const it of p.items) {
      lines.push(`| ${it.kind === "element" ? "Élément" : "Molécule"} | ${esc(it.ref)} | ${esc(it.label)} | ${it.addedAt} |`);
    }
  }
  lines.push("");
  if (p.notes) {
    lines.push("## Notes");
    lines.push("");
    lines.push(p.notes);
    lines.push("");
  }
  lines.push("## Historique");
  lines.push("");
  for (const ev of p.log) lines.push(`- ${ev.at} — ${ev.action}${ev.detail ? ` (${esc(ev.detail)})` : ""}`);
  lines.push("");
  lines.push("---");
  lines.push(
    "Données élémentaires et moléculaires : PubChem (NCBI/NLM), domaine public. Les projets NEXUS LAB sont des carnets de travail pédagogiques ; ils ne constituent pas une validation expérimentale.",
  );
  return lines.join("\n");
}
