import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, ConfirmDialog, downloadText, Notice, Panel, useToast } from "@/components/ui";
import { fmtBytes, fmtDate, useDict } from "@/i18n";
import { usePreferences } from "@/app/PreferencesContext";
import { APP_VERSION } from "@/app/version";
import { clearAppCaches, storageEstimate, type Preferences } from "@/storage/settings";
import { STUDY_LEVELS } from "@nexus-lab/physics-engine";
import { exportProjectBundle, projectStore } from "@/storage/projects";
import { historyStore } from "@/storage/history";
import { labReportsStore } from "@/storage/labReports";
import { isIndexedDbAvailable } from "@/storage/db";
import { detectWebGL } from "@/services/network";
import { elementRepository } from "@/scientific/elementRepository";
import { moleculeRepository } from "@/scientific/moleculeRepository";
import { MASS_MODEL_VERSION } from "@/scientific/mass";
import { useModules } from "@/app/useModules";
import OneIdPanel from "./OneIdPanel";
import type { Capabilities } from "@/services/capabilities";

export default function SettingsPage() {
  const d = useDict();
  const toast = useToast();
  const { prefs, update, capabilities, recommendation, profile } = usePreferences();
  const { modules, engines, ready: modulesReady } = useModules();
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null | undefined>(undefined);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [projectCount, setProjectCount] = useState<number | null>(null);
  const [swActive, setSwActive] = useState<boolean | null>(null);

  const refresh = async () => {
    setStorage(await storageEstimate());
    const list = await projectStore.list(true);
    setProjectCount(list.length);
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
      setSwActive(Boolean(reg?.active));
    } else setSwActive(false);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    void update({ [key]: value } as Partial<Preferences>);
    toast.push(d.settings.saved, "ok");
  };

  const webgl = detectWebGL();
  const idb = isIndexedDbAvailable();

  const exportAll = async () => {
    const list = await projectStore.list(true);
    if (list.length === 0) {
      toast.push(d.projects.noProjects, "info");
      return;
    }
    downloadText(`nexus-lab-projets-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(exportProjectBundle(list, APP_VERSION), null, 2));
  };

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">NEXUS LAB · v{APP_VERSION}</div>
          <h1>{d.settings.title}</h1>
          <p>{d.settings.subtitle}</p>
        </div>
      </header>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <OneIdPanel />

        <Panel title={d.settings.accessibility} className="stack">
          <div className="field">
            <span id="s-font-scale">{d.settings.fontScale}</span>
            <div className="seg" role="radiogroup" aria-labelledby="s-font-scale">
              {(["normal", "large", "xlarge"] as const).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={prefs.fontScale === s} className={`seg__btn ${prefs.fontScale === s ? "seg__btn--on" : ""}`} onClick={() => set("fontScale", s)}>
                  {d.settings.fontScaleLabel[s]}
                </button>
              ))}
            </div>
          </div>
          <label className="row" style={{ gap: 8, minHeight: "var(--touch)", alignItems: "flex-start" }}>
            <input type="checkbox" checked={prefs.reduceMotion} onChange={(e) => set("reduceMotion", e.target.checked)} style={{ marginTop: 4 }} />
            <span>
              {d.settings.reduceMotion}
              <span className="mut small" style={{ display: "block" }}>
                {d.settings.reduceMotionHint}
              </span>
            </span>
          </label>
          <div className="field">
            <label htmlFor="s-locale">{d.settings.language}</label>
            <select id="s-locale" className="select" value={prefs.locale} onChange={(e) => set("locale", e.target.value as Preferences["locale"])}>
              <option value="fr">Français</option>
              <option value="en" disabled>
                English — {d.status.unavailable}
              </option>
            </select>
            <p className="mut small" style={{ margin: "4px 0 0" }}>
              {d.settings.languageEnSoon}
            </p>
          </div>
        </Panel>

        <Panel title={d.settings.display} className="stack">
          <div className="field">
            <span id="s-elements-view">{d.settings.elementsView}</span>
            <div className="seg" role="radiogroup" aria-labelledby="s-elements-view">
              {(["auto", "grid", "list"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={prefs.elementsView === v} className={`seg__btn ${prefs.elementsView === v ? "seg__btn--on" : ""}`} onClick={() => set("elementsView", v)}>
                  {d.settings.elementsViewLabel[v]}
                </button>
              ))}
            </div>
            <p className="mut small" style={{ margin: "4px 0 0" }}>
              {d.settings.elementsViewHint}
            </p>
          </div>
          <div className="field">
            <span id="s-mol-style">
              {d.molecules.style} (3D)
            </span>
            <div className="seg" role="radiogroup" aria-labelledby="s-mol-style">
              {(["stick", "sphere", "line"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={prefs.moleculeStyle === v} className={`seg__btn ${prefs.moleculeStyle === v ? "seg__btn--on" : ""}`} onClick={() => set("moleculeStyle", v)}>
                  {v === "stick" ? d.molecules.styleStick : v === "sphere" ? d.molecules.styleSphere : d.molecules.styleLine}
                </button>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title={d.study.settingsTitle} className="stack">
          <p className="mut small" style={{ margin: 0 }}>
            {d.study.settingsHint}
          </p>
          <div className="field">
            <button
              type="button"
              className={`btn btn--sm ${prefs.studyMode ? "btn--primary" : ""}`}
              aria-pressed={prefs.studyMode}
              onClick={() => set("studyMode", !prefs.studyMode)}
            >
              <Icon name={prefs.studyMode ? "check" : "book"} size={15} />{" "}
              {prefs.studyMode ? d.study.settingsOn : d.study.settingsOff}
            </button>
            <p className="mut small" style={{ margin: "4px 0 0" }}>
              {d.study.settingsEffect}
            </p>
          </div>
          <div className="field">
            <span id="s-study-level">{d.study.levelTitle}</span>
            <div className="seg" role="radiogroup" aria-labelledby="s-study-level">
              {STUDY_LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={prefs.studyLevel === l.id}
                  className={`seg__btn ${prefs.studyLevel === l.id ? "seg__btn--on" : ""}`}
                  onClick={() => set("studyLevel", l.id)}
                >
                  {l.id === "college" ? d.study.levelCollege : l.id === "lycee" ? d.study.levelLycee : d.study.levelAdulte}
                </button>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title={d.settings.performance} className="stack">
          <p className="mut small" style={{ margin: 0 }}>
            {d.settings.performanceHint}
          </p>
          <div className="field">
            <span id="s-profile">{d.settings.profile}</span>
            <div className="seg" role="radiogroup" aria-labelledby="s-profile">
              {(["auto", "essential", "standard", "advanced"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={prefs.performanceProfile === v} className={`seg__btn ${prefs.performanceProfile === v ? "seg__btn--on" : ""}`} onClick={() => set("performanceProfile", v)}>
                  {d.settings.profileLabel[v]}
                </button>
              ))}
            </div>
          </div>
          <div className="props">
            <div className="prop">
              <div className="prop__label">{d.settings.profileEffective}</div>
              <div className="prop__value">{d.settings.profileLabel[profile]}</div>
              <div>
                <Badge tone={profile === "essential" ? "am" : "ok"}>{d.settings.profileLabel[profile]}</Badge>
              </div>
            </div>
            <div className="prop">
              <div className="prop__label">{d.settings.profileRecommended}</div>
              <div className="prop__value small">
                {d.settings.profileLabel[recommendation.profile]} — {recommendation.reasons.map((r) => d.settings.profileReasons[r]).join(", ")}
              </div>
              <div />
            </div>
          </div>
          <details>
            <summary className="small" style={{ cursor: "pointer", minHeight: "var(--touch)", display: "flex", alignItems: "center" }}>
              {d.settings.capabilities}
            </summary>
            <div className="props" style={{ marginTop: 6 }}>
              {(Object.keys(capabilities) as Array<keyof Capabilities>).map((k) => {
                const v = capabilities[k];
                const text = v === null ? d.settings.notExposed : typeof v === "boolean" ? (v ? d.settings.yes : d.settings.no) : String(v);
                return (
                  <div className="prop" key={k}>
                    <div className="prop__label">{d.settings.capabilityLabel[k] ?? k}</div>
                    <div className={`prop__value small ${v === null ? "prop__value--na" : ""}`}>{text}</div>
                    <div />
                  </div>
                );
              })}
            </div>
          </details>
        </Panel>

        <Panel title={d.settings.modulesEngines} className="stack">
          <p className="mut small" style={{ margin: 0 }}>
            {d.settings.modulesEnginesHint}
          </p>
          <div>
            <div className="kicker">{d.settings.modulesList}</div>
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {modules.map((m) => (
                <li key={m.manifest.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px solid var(--line2)", gap: 8 }}>
                  <span className="small">
                    <strong>{m.manifest.id}</strong> <span className="mono mut">v{m.manifest.version}</span> · {d.settings.phase} {m.manifest.phase}
                    {m.missingEngines.length > 0 && (
                      <span className="mut" style={{ display: "block" }}>
                        {d.settings.missingEngines} : {m.missingEngines.join(", ")}
                      </span>
                    )}
                    {m.missingPlatform.length > 0 && (
                      <span className="mut" style={{ display: "block" }}>
                        {d.settings.missingPlatform} : {m.missingPlatform.join(", ")}
                      </span>
                    )}
                  </span>
                  {!modulesReady && m.manifest.status === "available" ? (
                    <Badge>{d.status.loading}</Badge>
                  ) : (
                    <Badge tone={m.status === "available" ? "ok" : m.status === "planned" ? "" : "am"}>{d.settings.moduleStatus[m.status]}</Badge>
                  )}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="kicker">{d.settings.enginesList}</div>
            {!modulesReady ? (
              <p className="mut small" style={{ margin: 0 }}>{d.status.loading}</p>
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {engines.map((e) => (
                  <li key={e.id} className="row between" style={{ padding: "6px 0", borderBottom: "1px solid var(--line2)", gap: 8 }}>
                    <span className="small">
                      <strong>{e.name}</strong>
                      <span className="mono mut" style={{ display: "block" }}>
                        {e.id} v{e.version} · {d.settings.engineLevel} {e.modelLevel}
                      </span>
                      {e.note && <span className="mut" style={{ display: "block" }}>{e.note}</span>}
                    </span>
                    <Badge tone={e.available ? "ok" : "am"}>{e.available ? d.settings.engineAvailable : d.settings.engineUnavailable}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        <Panel title={d.settings.storage} className="stack">
          <div className="props">
            <div className="prop">
              <div className="prop__label">{d.settings.storageEstimate}</div>
              <div className="prop__value">
                {storage === undefined ? d.status.loading : storage === null ? <span className="prop__value--na">{d.home.storageUnknown}</span> : `${fmtBytes(storage.usage)} / ${fmtBytes(storage.quota)}`}
              </div>
              <div />
            </div>
            <div className="prop">
              <div className="prop__label">{d.projects.title}</div>
              <div className="prop__value">{projectCount === null ? d.status.loading : projectCount}</div>
              <div />
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn btn--sm" onClick={() => void exportAll()} disabled={!idb}>
              <Icon name="download" size={15} /> {d.settings.exportAll}
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() =>
                void clearAppCaches().then((n) => {
                  toast.push(`${d.settings.clearCachesDone} (${n})`, "ok");
                  void refresh();
                })
              }
            >
              <Icon name="refresh" size={15} /> {d.settings.clearCaches}
            </button>
          </div>
          <div>
            <div className="kicker" style={{ color: "var(--mg)" }}>
              {d.settings.dangerZone}
            </div>
            <button type="button" className="btn btn--sm btn--danger" onClick={() => setConfirmWipe(true)} disabled={!idb}>
              <Icon name="trash" size={15} /> {d.settings.deleteAll}
            </button>
          </div>
        </Panel>

        <Panel title={d.settings.diagnostics} className="stack">
          <p className="mut small" style={{ margin: 0 }}>
            {d.settings.diagnosticsHint}
          </p>
          <div className="props">
            <div className="prop">
              <div className="prop__label">{d.settings.serviceWorker}</div>
              <div className="prop__value">{swActive === null ? d.status.loading : swActive ? d.settings.yes : d.settings.no}</div>
              <div>{swActive ? <Badge tone="ok">{d.status.installed}</Badge> : null}</div>
            </div>
            <div className="prop">
              <div className="prop__label">{d.settings.webgl}</div>
              <div className="prop__value">{webgl ? d.settings.supported : d.settings.unsupported}</div>
              <div>{webgl ? <Badge tone="ok">3D</Badge> : <Badge tone="am">2D</Badge>}</div>
            </div>
            <div className="prop">
              <div className="prop__label">{d.settings.indexedDb}</div>
              <div className="prop__value">{idb ? d.settings.supported : d.settings.unsupported}</div>
              <div />
            </div>
            <div className="prop">
              <div className="prop__label">{d.settings.userAgent}</div>
              <div className="prop__value small" style={{ wordBreak: "break-word" }}>
                {typeof navigator !== "undefined" ? navigator.userAgent : d.status.noData}
              </div>
              <div />
            </div>
            <div className="prop">
              <div className="prop__label">{d.settings.datasets}</div>
              <div className="prop__value small">
                {elementRepository.dataset.datasetId} · {fmtDate(elementRepository.dataset.retrievedAt)}
                <br />
                {moleculeRepository.index.datasetId} · {fmtDate(moleculeRepository.index.generatedAt)}
                <br />
                modèle de masse molaire {MASS_MODEL_VERSION}
              </div>
              <div />
            </div>
          </div>
        </Panel>

        <Panel title={d.settings.privacy} className="stack">
          <p className="small" style={{ margin: 0 }}>
            {d.settings.privacyText}
          </p>
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {d.settings.privacyPoints.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <Notice kind="info">{d.settings.externalNote}</Notice>
        </Panel>

        <Panel title={d.settings.about} className="stack">
          <p className="small" style={{ margin: 0 }}>
            NEXUS LAB v{APP_VERSION} — {d.app.ecosystem}. {d.app.tagline}
          </p>
          <p className="mut small" style={{ margin: 0 }}>
            {d.settings.aboutLicenses}
          </p>
          <ul className="small mono" style={{ margin: 0, paddingLeft: 18 }}>
            <li>React, React Router, Vite, vite-plugin-pwa, idb — MIT / ISC</li>
            <li>RDKit MinimalLib (@rdkit/rdkit) — BSD-3-Clause</li>
            <li>3Dmol.js — BSD-3-Clause</li>
            <li>Polices Orbitron, Rajdhani, Share Tech Mono — SIL OFL 1.1</li>
            <li>Données PubChem (NCBI/NLM) — domaine public, citation demandée</li>
          </ul>
          <Notice kind="warn">{d.settings.safetyNote}</Notice>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirmWipe}
        title={d.settings.deleteAll}
        message={d.settings.deleteAllConfirm}
        danger
        confirmLabel={d.actions.delete}
        onCancel={() => setConfirmWipe(false)}
        onConfirm={() =>
          void (async () => {
            setConfirmWipe(false);
            const r = await projectStore.removeAll();
            await historyStore.clear();
            await labReportsStore.clear();
            await clearAppCaches();
            if (r.ok) toast.push(d.settings.deleteAllDone, "ok");
            else toast.push(r.error, "error");
            await refresh();
          })()
        }
      />
    </div>
  );
}
