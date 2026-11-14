import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import type { Project, ProjectItemKind } from "@/storage/db";
import { projectStore } from "@/storage/projects";

/**
 * Bouton « Ajouter à un projet » : liste les projets locaux, permet d'en créer un.
 * Toutes les écritures passent par projectStore (Result explicite, quota géré).
 */
export function AddToProjectButton({ kind, refId, label }: { kind: ProjectItemKind; refId: string; label: string }) {
  const d = useDict();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    projectStore.list().then((l) => !cancelled && setProjects(l));
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const addTo = async (projectId: string, title: string) => {
    setBusy(true);
    const r = await projectStore.addItem(projectId, { kind, ref: refId, label });
    setBusy(false);
    if (r.ok) {
      toast.push(`${d.projects.addedTo} « ${title} »`, "ok");
      setOpen(false);
    } else if (r.error === "DUPLICATE") {
      toast.push(d.projects.alreadyIn, "info");
    } else if (r.error === "QUOTA") {
      toast.push(d.projects.quotaError, "error");
    } else {
      toast.push(r.error, "error");
    }
  };

  const createAndAdd = async () => {
    if (!newTitle.trim()) return;
    setBusy(true);
    const c = await projectStore.create({ title: newTitle });
    setBusy(false);
    if (!c.ok) {
      toast.push(c.error === "QUOTA" ? d.projects.quotaError : c.error, "error");
      return;
    }
    setNewTitle("");
    await addTo(c.value.id, c.value.title);
  };

  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>
        <Icon name="folder" size={17} /> {d.projects.addTo}
      </button>
      {open && (
        <div className="dialog-backdrop" onClick={() => setOpen(false)}>
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="atp-title" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ marginBottom: 10 }}>
              <h3 id="atp-title">{d.projects.addTo}</h3>
              <button type="button" className="btn btn--ghost btn--icon" onClick={() => setOpen(false)} aria-label={d.actions.close}>
                <Icon name="x" size={18} />
              </button>
            </div>
            <p className="mut small">
              {kind === "element" ? d.projects.kindElement : d.projects.kindMolecule} : <strong>{label}</strong>
            </p>
            {projects === null ? (
              <p className="mut">{d.status.loading}</p>
            ) : projects.length === 0 ? (
              <p className="mut">{d.projects.noProjects}</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", maxHeight: 240, overflowY: "auto" }}>
                {projects.map((p) => {
                  const already = p.items.some((i) => i.kind === kind && i.ref === refId);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="btn"
                        style={{ width: "100%", justifyContent: "space-between", marginBottom: 6 }}
                        disabled={busy || already}
                        onClick={() => void addTo(p.id, p.title)}
                      >
                        <span>{p.title}</span>
                        <span className="mut small">{already ? d.projects.alreadyIn : `${p.items.length}`}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void createAndAdd();
              }}
            >
              <label className="sr-only" htmlFor="atp-new">
                {d.projects.name}
              </label>
              <input id="atp-new" className="input" style={{ flex: 1 }} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={d.projects.create} maxLength={200} />
              <button type="submit" className="btn btn--primary" disabled={busy || !newTitle.trim()}>
                <Icon name="plus" size={16} /> {d.projects.createAndAdd}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
