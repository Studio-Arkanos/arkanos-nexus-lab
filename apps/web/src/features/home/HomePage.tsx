import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "@/components/Icon";
import { Badge, Notice, Panel, useToast } from "@/components/ui";
import { fmtBytes, fmtDate, useDict } from "@/i18n";
import { useOnline } from "@/services/network";
import type { HistoryEntry, Project } from "@/storage/db";
import { historyStore } from "@/storage/history";
import { labReportsStore, type SavedLabReport } from "@/storage/labReports";
import { projectStore } from "@/storage/projects";
import { storageEstimate } from "@/storage/settings";
import { usePreferences } from "@/app/PreferencesContext";
import { usePwaStatus } from "@/app/pwa";
import { NAV_ITEMS } from "@/app/AppShell";
import { useModules } from "@/app/useModules";
import type { ModuleStatus } from "@nexus-lab/domain";
import { elementRepository } from "@/scientific/elementRepository";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import "./home.css";

export default function HomePage() {
  const d = useDict();
  const toast = useToast();
  const online = useOnline();
  const { prefs, update } = usePreferences();
  const { offlineReady, needRefresh } = usePwaStatus();
  const { modules: resolved, ready: modulesReady } = useModules();
  const [projects, setProjects] = useState<Project[]>([]);
  const [recentMol, setRecentMol] = useState<HistoryEntry[]>([]);
  const [recentEl, setRecentEl] = useState<HistoryEntry[]>([]);
  const [reports, setReports] = useState<SavedLabReport[]>([]);
  /** Route du module où l'expérience a été produite (le journal n'a pas d'écran dédié). */
  const reportRoute = (kind: SavedLabReport["kind"]): string =>
    kind === "reaction" || kind === "virtual-lab"
      ? "/simulations"
      : kind === "materials"
        ? "/materiaux"
        : kind === "biolab"
          ? "/biolab"
          : kind === "physics"
            ? "/physique"
            : kind === "assistant"
              ? "/assistant"
              : "/labo";
  const removeReport = async (id: string) => {
    await labReportsStore.remove(id);
    setReports((prev) => prev.filter((r) => r.id !== id));
    toast.push(d.home.experimentsDeleted, "ok");
  };
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null | undefined>(undefined);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(prefs.welcomeName);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [p, m, e, s, rpts] = await Promise.all([
        projectStore.list(),
        historyStore.recent("molecule", 5),
        historyStore.recent("element", 6),
        storageEstimate(),
        labReportsStore.list(),
      ]);
      if (cancelled) return;
      setProjects(p.slice(0, 5));
      setRecentMol(m);
      setRecentEl(e);
      setStorage(s);
      setReports(rpts.slice(0, 5));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => setNameDraft(prefs.welcomeName), [prefs.welcomeName]);

  /**
   * Raccourcis de l'accueil. Les compteurs viennent des catalogues réels, jamais d'une constante
   * écrite à la main : une tuile qui annonce « 118 éléments » doit rester vraie si le jeu de données
   * change.
   */
  const quickLinks: Array<{ to: string; label: string; detail: string; icon: IconName; hint?: string }> = [
    {
      to: "/elements",
      label: d.nav.elements,
      detail: `${elementRepository.all().length} ${d.home.quickCountElements}`,
      icon: "atom",
    },
    {
      to: "/molecules",
      label: d.nav.molecules,
      detail: `${moleculeRepository.all().length} ${d.home.quickCountMolecules}`,
      icon: "molecule",
    },
    { to: "/molecules/atelier", label: d.home.quickMolecule, detail: d.home.quickStudioDetail, icon: "molecule", hint: d.home.quickMoleculeHint },
    { to: "/simulations", label: d.nav.simulations, detail: d.home.quickSimDetail, icon: "flask" },
    { to: "/biolab", label: d.nav.biolab, detail: d.home.quickBioDetail, icon: "dna" },
    { to: "/assistant", label: d.nav.assistant, detail: d.home.quickAssistantDetail, icon: "bot" },
  ];

  const statusOf = (route: string): ModuleStatus | null => resolved.find((m) => m.manifest.route === route)?.status ?? null;
  const modules: Array<{ to: string; label: string; icon: IconName; available: boolean; status: ModuleStatus; detail: string }> = NAV_ITEMS.filter((n) => n.to !== "/" && n.to !== "/parametres").map((n) => ({
    to: n.to,
    label: d.nav[n.key],
    icon: n.icon,
    // Statut effectif issu du registre des modules (moteurs + capacités vérifiés), jamais de la seule déclaration de navigation.
    // Le statut du registre prime : un module « paused » doit s'afficher « En pause », jamais
    // « À venir » (ce qui laisserait croire qu'il reste à construire) ni « Disponible ».
    status: statusOf(n.to) ?? (n.available ? "available" : "planned"),
    available: (statusOf(n.to) ?? (n.available ? "available" : "planned")) === "available",
    detail:
      n.key === "elements"
        ? `${elementRepository.all().length} éléments`
        : n.key === "molecules"
          ? `${moleculeRepository.all().length} molécules · Atelier 2D/3D · RDKit`
          : n.key === "simulations"
            ? "Équations BigInt · Labo virtuel (5 expériences)"
            : n.key === "lab"
              ? "Paillasse virtuelle · Mélanges, titrages, molécules, organismes modèles"
              : n.key === "materials"
              ? "12 matériaux sourcés · Mailles cristallines 3D"
              : n.key === "biolab"
                ? "Atlas cellulaire · 8 simulations éducatives L3"
                : n.key === "physics"
                  ? "3 expériences L1 · Incertitudes GUM · Convertisseur d'unités"
                  : n.key === "study"
                  ? "3 parcours guidés · 3 niveaux de lecture · défis vérifiés par calcul"
                  : n.key === "assistant"
                  ? "NEXUS AI · Glossaire hors ligne · Calculs délégués"
                  : n.key === "library"
                    ? "Données, projets, historique"
                    : d.status.comingSoon,
  }));

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{d.app.tagline}</div>
          {editingName ? (
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void update({ welcomeName: nameDraft.trim().slice(0, 60) });
                setEditingName(false);
              }}
            >
              <label className="sr-only" htmlFor="welcome-name">
                {d.home.welcomeEdit}
              </label>
              <input id="welcome-name" className="input" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} maxLength={60} autoFocus style={{ maxWidth: 260 }} />
              <button type="submit" className="btn btn--primary btn--sm">
                {d.actions.save}
              </button>
            </form>
          ) : (
            <h1 style={{ textTransform: "none", letterSpacing: "0.04em" }}>
              {d.home.welcome}
              {prefs.welcomeName ? `, ${prefs.welcomeName}` : ""}
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditingName(true)} aria-label={d.home.welcomeEdit} style={{ marginLeft: 6, verticalAlign: "middle" }}>
                <Icon name="settings" size={14} />
              </button>
            </h1>
          )}
          <p>{d.home.intro}</p>
        </div>
      </header>

      {/*
        Actions rapides — refondues.

        Avant : sept boutons strictement identiques, à la même taille, sans hiérarchie. Rien ne
        distinguait « créer un projet » (une action) de « ouvrir le tableau périodique » (un
        déplacement), et un seul portait une couleur. L'œil ne savait pas par où commencer.

        Maintenant : **une action principale** mise en avant, puis des raccourcis de navigation
        présentés comme des tuiles avec leur contexte (« 118 éléments », « 30 molécules »). La
        différence entre *faire* et *aller voir* devient lisible d'un coup d'œil.
      */}
      <div className="quick">
        <div className="quick__primary">
          <Link to="/projets" className="btn btn--primary quick__create">
            <Icon name="plus" size={16} /> {d.home.quickCreate}
          </Link>
          <span className="small mut quick__hint">{d.home.quickCreateHint}</span>
        </div>
        <div className="quick__grid">
          {quickLinks.map((q) => (
            <Link key={q.to} to={q.to} className="quick__tile" title={q.hint}>
              <Icon name={q.icon} size={18} />
              <span className="quick__tile-text">
                <strong>{q.label}</strong>
                <span className="mut small">{q.detail}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <Panel title={d.home.modules}>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {modules.map((m) => (
              <li key={m.to}>
                <Link to={m.to} className="module-row">
                  <span className="module-row__main">
                    <Icon name={m.icon} size={18} style={{ color: m.available ? "var(--cy)" : "var(--mut)", flex: "none" }} />
                    <span className="module-row__text">
                      <strong>{m.label}</strong>
                      <span className="mut small">{m.detail}</span>
                    </span>
                  </span>
                  <span className="module-row__status">
                    {!modulesReady && m.status === "available" ? <Badge>{d.status.loading}</Badge> : <Badge tone={m.status === "available" ? "ok" : m.status === "planned" ? "" : "am"}>{d.home.moduleStatusShort[m.status]}</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="stack">
          <Panel title={d.home.recentProjects} action={<Link to="/projets" className="small">{d.actions.open} →</Link>}>
            {projects.length === 0 ? (
              <p className="mut small" style={{ margin: 0 }}>{d.home.noProjects}</p>
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {projects.map((p) => (
                  <li key={p.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px solid var(--line2)" }}>
                    <Link to={`/projets/${p.id}`}>{p.title}</Link>
                    <span className="mono mut small">{fmtDate(p.updatedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title={d.home.recentMolecules}>
            {recentMol.length === 0 ? (
              <p className="mut small" style={{ margin: 0 }}>{d.home.noHistory}</p>
            ) : (
              <div className="chips">
                {recentMol.map((h) => (
                  <Link key={h.id} to={`/molecules/${h.ref}`} className="chip">
                    {h.label}
                  </Link>
                ))}
              </div>
            )}
          </Panel>
          <Panel title={d.home.recentElements}>
            {recentEl.length === 0 ? (
              <p className="mut small" style={{ margin: 0 }}>{d.home.noHistory}</p>
            ) : (
              <div className="chips">
                {recentEl.map((h) => (
                  <Link key={h.id} to={`/elements/${h.ref}`} className="chip">
                    {h.label}
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel title={d.home.experiments} action={<Link to="/simulations" className="small">{d.actions.open} →</Link>}>
          {reports.length === 0 ? (
            <p className="mut small" style={{ margin: 0 }}>{d.home.experimentsNone}</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {reports.map((rp) => (
                <li key={rp.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px solid var(--line2)" }}>
                  <span className="small">
                    <Link to={reportRoute(rp.kind)} title={d.home.experimentsOpen}>
                      <strong>{rp.title}</strong>
                    </Link>
                    <span className="mut" style={{ display: "block" }}>{rp.summary}</span>
                  </span>
                  <span className="row" style={{ gap: 8, alignItems: "center" }}>
                    <span className="mono mut small">{fmtDate(rp.createdAt)}</span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => void removeReport(rp.id)}
                      aria-label={`${d.home.experimentsDelete} : ${rp.title}`}
                      title={d.home.experimentsDelete}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={`${d.home.storage} · ${d.home.connection} · ${d.home.updates}`}>
          <div className="props">
            <div className="prop">
              <div className="prop__label">{d.home.storage}</div>
              <div className="prop__value">
                {storage === undefined ? d.status.loading : storage === null ? <span className="prop__value--na">{d.home.storageUnknown}</span> : `${fmtBytes(storage.usage)} ${d.home.storageUsed} / ${fmtBytes(storage.quota)}`}
              </div>
              <div />
            </div>
            <div className="prop">
              <div className="prop__label">{d.home.connection}</div>
              <div className="prop__value">{online ? d.status.online : `${d.status.offline} — ${d.status.offlineHint}`}</div>
              <div>{online ? <Badge tone="ok">{d.status.online}</Badge> : <Badge tone="am">{d.status.offline}</Badge>}</div>
            </div>
            <div className="prop">
              <div className="prop__label">{d.home.updates}</div>
              <div className="prop__value" style={{ fontFamily: "var(--fb)" }}>
                {needRefresh ? d.status.updateAvailable : offlineReady ? d.status.installed : d.home.noUpdate}
              </div>
              <div />
            </div>
          </div>
        </Panel>
      </div>

      <div style={{ marginTop: 14 }}>
        <Notice kind="info">
          {d.provenance.externalData} : PubChem (NCBI/NLM). {d.provenance.notValidation}
        </Notice>
      </div>
    </div>
  );
}
