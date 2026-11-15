import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "@/components/Icon";
import { Badge, ConfirmDialog, downloadText, EmptyState, Loading, Notice, Panel, useToast } from "@/components/ui";
import { fmtDate, useDict } from "@/i18n";
import type { Project } from "@/storage/db";
import { exportProject, projectStore, projectToMarkdown } from "@/storage/projects";
import { APP_VERSION } from "@/app/version";
import "./projects.css";

const AUTOSAVE_MS = 900;

export default function ProjectDetailPage() {
  const d = useDict();
  const toast = useToast();
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<number | null>(null);

  const load = useCallback(async () => {
    const p = await projectStore.get(id);
    setProject(p);
    if (p) {
      setTitle(p.title);
      setDescription(p.description);
      setNotes(p.notes);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Sauvegarde automatique locale (debounce) — jamais silencieusement incomplète : toast en cas d'échec.
  useEffect(() => {
    if (!dirty || !project) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      setSaving(true);
      const r = await projectStore.update(project.id, { title, description, notes });
      setSaving(false);
      if (r.ok) {
        setProject(r.value);
        setDirty(false);
      } else {
        toast.push(r.error === "QUOTA" ? d.projects.quotaError : r.error, "error");
      }
    }, AUTOSAVE_MS);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [title, description, notes, dirty, project, toast, d]);

  if (project === undefined) {
    return (
      <div className="page">
        <Loading />
      </div>
    );
  }
  if (project === null) {
    return (
      <div className="page">
        <EmptyState title={d.status.noData} icon="folder">
          <Link to="/projets" className="btn" style={{ marginTop: 10 }}>
            {d.actions.back}
          </Link>
        </EmptyState>
      </div>
    );
  }

  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "projet";

  const act = async (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg?: string) => {
    const r = await fn();
    if (r.ok) {
      if (okMsg) toast.push(okMsg, "ok");
      await load();
    } else toast.push(r.error ?? d.status.error, "error");
  };

  return (
    <div className="page">
      <nav className="row between" style={{ marginBottom: 12 }}>
        <Link to="/projets" className="btn btn--ghost btn--sm">
          <Icon name="chevron-left" size={16} /> {d.projects.title}
        </Link>
        <span className="mono mut small" aria-live="polite">
          {saving ? d.status.loading : dirty ? "…" : `${d.projects.autosave} · ${d.projects.saved}`}
        </span>
      </nav>

      <Panel notch className="stack">
        <div className="field">
          <label htmlFor="pd-title">{d.projects.name}</label>
          <input
            id="pd-title"
            className="input"
            value={title}
            maxLength={200}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            style={{ fontFamily: "var(--ft)", fontSize: 18 }}
          />
        </div>
        <div className="field">
          <label htmlFor="pd-desc">{d.projects.description}</label>
          <textarea
            id="pd-desc"
            className="textarea"
            value={description}
            maxLength={4000}
            style={{ minHeight: 64 }}
            onChange={(e) => {
              setDescription(e.target.value);
              setDirty(true);
            }}
          />
        </div>
        <div className="row">
          {project.archived && <Badge tone="am">{d.projects.archived}</Badge>}
          <span className="mono mut small">
            {d.projects.created} {fmtDate(project.createdAt)} · {d.projects.updated} {fmtDate(project.updatedAt)}
          </span>
        </div>
        <div className="row">
          <button type="button" className="btn btn--sm" onClick={() => downloadText(`${slug}.nexus-lab.json`, JSON.stringify(exportProject(project, APP_VERSION), null, 2))}>
            <Icon name="download" size={15} /> {d.projects.exportJson}
          </button>
          <button type="button" className="btn btn--sm" onClick={() => downloadText(`${slug}.md`, projectToMarkdown(project, APP_VERSION), "text/markdown")}>
            <Icon name="download" size={15} /> {d.projects.exportMd}
          </button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() =>
              void act(async () => {
                const r = await projectStore.duplicate(project.id);
                if (r.ok) navigate(`/projets/${r.value.id}`);
                return r;
              })
            }
          >
            <Icon name="copy" size={15} /> {d.actions.duplicate}
          </button>
          <button type="button" className="btn btn--sm" onClick={() => void act(() => projectStore.setArchived(project.id, !project.archived))}>
            {project.archived ? d.actions.unarchive : d.actions.archive}
          </button>
          <button type="button" className="btn btn--sm btn--danger" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={15} /> {d.actions.delete}
          </button>
        </div>
      </Panel>

      <div className="grid-2" style={{ marginTop: 14, alignItems: "start" }}>
        <Panel title={d.projects.items} action={<Badge>{project.items.length}</Badge>}>
          {project.items.length === 0 ? (
            <EmptyState title={d.projects.noItems}>
              <div className="row" style={{ justifyContent: "center", marginTop: 8 }}>
                <Link to="/elements" className="btn btn--sm">
                  {d.nav.elements}
                </Link>
                <Link to="/molecules" className="btn btn--sm">
                  {d.nav.molecules}
                </Link>
              </div>
            </EmptyState>
          ) : (
            <ul className="item-list">
              {project.items.map((it) => (
                <li key={it.id} className="item-row">
                  <Badge tone={it.kind === "element" ? "cy" : "vio"}>{it.kind === "element" ? d.projects.kindElement : d.projects.kindMolecule}</Badge>
                  <Link to={it.kind === "element" ? `/elements/${it.ref}` : `/molecules/${it.ref}`} style={{ flex: 1 }}>
                    {it.label}
                  </Link>
                  <span className="mono mut small">{fmtDate(it.addedAt)}</span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => void act(() => projectStore.removeItem(project.id, it.id))} aria-label={`${d.actions.remove} ${it.label}`}>
                    <Icon name="x" size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="stack">
          <Panel title={d.projects.notes}>
            <label className="sr-only" htmlFor="pd-notes">
              {d.projects.notes}
            </label>
            <textarea
              id="pd-notes"
              className="textarea"
              value={notes}
              maxLength={50000}
              style={{ minHeight: 220 }}
              onChange={(e) => {
                setNotes(e.target.value);
                setDirty(true);
              }}
              placeholder="Observations, hypothèses, références…"
            />
            <p className="mut small" style={{ margin: "6px 0 0" }}>
              {d.projects.autosave}. Texte brut uniquement (aucun contenu actif n'est interprété).
            </p>
          </Panel>
          <Panel title={d.projects.history}>
            <ul className="log">
              {[...project.log].reverse().slice(0, 20).map((ev, i) => (
                <li key={i} className="mono small">
                  <span className="mut">{fmtDate(ev.at)}</span> · {ev.action}
                  {ev.detail ? <span className="mut"> ({ev.detail})</span> : null}
                </li>
              ))}
            </ul>
          </Panel>
          <Notice kind="info">{d.provenance.notValidation}</Notice>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={d.actions.delete}
        message={d.projects.confirmDelete}
        danger
        confirmLabel={d.actions.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() =>
          void (async () => {
            const r = await projectStore.remove(project.id);
            setConfirmDelete(false);
            if (r.ok) {
              toast.push(d.projects.deleted, "ok");
              navigate("/projets");
            } else toast.push(r.error, "error");
          })()
        }
      />
    </div>
  );
}
