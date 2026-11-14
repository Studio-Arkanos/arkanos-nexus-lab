import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, EmptyState, Loading, Notice, Panel, SearchInput, useToast } from "@/components/ui";
import { fmtDate, useDict } from "@/i18n";
import type { Project } from "@/storage/db";
import { isIndexedDbAvailable } from "@/storage/db";
import { importProjectFile, projectStore } from "@/storage/projects";
import { elementRepository } from "@/scientific/elementRepository";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import "./projects.css";

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export default function ProjectsPage() {
  const d = useDict();
  const toast = useToast();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const idbOk = isIndexedDbAvailable();

  const refresh = useCallback(async () => {
    setProjects(await projectStore.search(query, showArchived));
  }, [query, showArchived]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const r = await projectStore.create({ title, description });
    if (!r.ok) {
      toast.push(r.error === "QUOTA" ? d.projects.quotaError : r.error, "error");
      return;
    }
    setTitle("");
    setDescription("");
    setCreating(false);
    navigate(`/projets/${r.value.id}`);
  };

  const onImport = async (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) {
      toast.push(`${d.projects.importError} (fichier > 2 Mio)`, "error");
      return;
    }
    try {
      const text = await file.text();
      const json: unknown = JSON.parse(text);
      const r = await importProjectFile(json, {
        elementExists: (ref) => elementRepository.byAtomicNumber(Number(ref)) !== null,
        moleculeExists: (ref) => moleculeRepository.summary(ref) !== null,
      });
      if (!r.ok) {
        toast.push(`${d.projects.importError} ${r.error}`, "error");
        return;
      }
      const details = [
        r.value.imported > 1 ? `${r.value.imported} projets` : null,
        r.value.droppedItems ? `${r.value.droppedItems} entrée(s) invalide(s) écartée(s)` : null,
        r.value.errors.length ? `${r.value.errors.length} projet(s) ignoré(s)` : null,
      ].filter(Boolean);
      toast.push(`${d.projects.importOk}${details.length ? ` (${details.join(" · ")})` : ""}`, r.value.errors.length ? "info" : "ok");
      await refresh();
    } catch {
      toast.push(d.projects.importError, "error");
    }
  };

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">Module 09 — Project Workspace</div>
          <h1>{d.projects.title}</h1>
          <p>{d.projects.subtitle}</p>
        </div>
        <div className="row">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = "";
            }}
          />
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={!idbOk}>
            <Icon name="upload" size={16} /> {d.projects.importJson}
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setCreating((c) => !c)} disabled={!idbOk} aria-expanded={creating}>
            <Icon name="plus" size={16} /> {d.projects.create}
          </button>
        </div>
      </header>

      {!idbOk && <Notice kind="error">IndexedDB n'est pas disponible dans ce navigateur : les projets ne peuvent pas être enregistrés.</Notice>}

      {creating && (
        <Panel title={d.projects.create} className="stack" notch>
          <form className="stack" onSubmit={(e) => void create(e)}>
            <div className="field">
              <label htmlFor="p-title">{d.projects.name}</label>
              <input id="p-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="p-desc">{d.projects.description}</label>
              <textarea id="p-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} style={{ minHeight: 70 }} />
            </div>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn" onClick={() => setCreating(false)}>
                {d.actions.cancel}
              </button>
              <button type="submit" className="btn btn--primary" disabled={!title.trim()}>
                {d.actions.create}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <div className="row" style={{ margin: "12px 0" }}>
        <SearchInput value={query} onChange={setQuery} placeholder={d.projects.search} label={d.actions.search} />
        <label className="row" style={{ gap: 6 }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> {d.projects.showArchived}
        </label>
      </div>

      {projects === null ? (
        <Loading />
      ) : projects.length === 0 ? (
        <EmptyState title={query ? d.status.noResults : d.projects.noProjects} icon="folder" />
      ) : (
        <ul className="proj-list">
          {projects.map((p) => (
            <li key={p.id}>
              <Link to={`/projets/${p.id}`} className="proj-card">
                <div className="row between">
                  <strong>{p.title}</strong>
                  <span className="row" style={{ gap: 6 }}>
                    {p.archived && <Badge tone="am">{d.projects.archived}</Badge>}
                    <Badge>{p.items.length}</Badge>
                  </span>
                </div>
                {p.description && <p className="mut small" style={{ margin: "4px 0" }}>{p.description.slice(0, 160)}</p>}
                <div className="mono mut small">
                  {d.projects.updated} {fmtDate(p.updatedAt)}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
