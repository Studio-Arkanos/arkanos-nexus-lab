import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  buildReportDraft,
  QUIZ_BANK,
  SCIENTIFIC_GLOSSARY_ALL,
  type AssistantAnswer,
  type GlossaryEntry,
  type PedagogicalLevel,
} from "@nexus-lab/assistant-engine";
import type { CalculationMetadata } from "@nexus-lab/simulation-contracts";
import { CalculationMeta } from "@/components/CalculationMeta";
import { Icon } from "@/components/Icon";
import { Badge, Notice, Panel, downloadText, useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import { assistantEngine, optionalRemoteReformulate } from "@/scientific/assistantClient";
import { useOnline } from "@/services/network";
import { labReportsStore } from "@/storage/labReports";
import { projectStore } from "@/storage/projects";
import "./assistant.css";

type AssistantTab = "qa" | "glossary" | "practice";

interface ConversationTurn {
  id: string;
  query: string;
  level: PedagogicalLevel;
  ok: boolean;
  error?: string;
  answer?: AssistantAnswer;
  metadata: CalculationMetadata;
  remoteReformulation?: string;
  remoteError?: string;
}

const EXAMPLE_QUERIES: ReadonlyArray<{ label: string; query: string }> = [
  { label: "Masse molaire caféine", query: "Masse molaire de C8H10N4O2" },
  { label: "Équilibrer Fe + O₂", query: "Fe + O2 -> Fe2O3" },
  { label: "Fiche Oxygène", query: "Oxygène" },
  { label: "Fiche Diamant (matériau)", query: "Diamant" },
  { label: "Compacité & non-extrapolation", query: "compacité APF" },
  { label: "Cinétique Michaelis-Menten", query: "Michaelis-Menten" },
  { label: "Test garde-fou (refus attendu)", query: "Quelle posologie médicale recommandes-tu ?" },
];

export default function AssistantPage() {
  const d = useDict();
  const toast = useToast();
  const online = useOnline();

  const [tab, setTab] = useState<AssistantTab>("qa");
  const [level, setLevel] = useState<PedagogicalLevel>("lycee");
  const [query, setQuery] = useState("Masse molaire de C8H10N4O2");
  const [running, setRunning] = useState(false);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);

  // Connecteur rédactionnel distant (strictement facultatif, désactivé par défaut, mémoire de session uniquement)
  const [remoteEnabled, setRemoteEnabled] = useState(false);
  const [remoteEndpoint, setRemoteEndpoint] = useState("https://api.openai.com/v1/chat/completions");
  const [remoteModel, setRemoteModel] = useState("gpt-4o-mini");
  const [remoteApiKey, setRemoteApiKey] = useState("");

  // Glossaire
  const [glossaryQuery, setGlossaryQuery] = useState("");
  const [glossaryCategory, setGlossaryCategory] = useState<string>("all");

  // Entraînement (quiz)
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizAnsweredIds, setQuizAnsweredIds] = useState<string[]>([]);

  // Générateur de compte rendu
  const [reportTitle, setReportTitle] = useState("Étude stœchiométrique — Oxydation théorique du fer");
  const [reportDomain, setReportDomain] = useState("Chimie générale (NEXUS LAB)");
  const [reportObjective, setReportObjective] = useState("Vérifier la conservation des atomes sur l'équation Fe + O2 -> Fe2O3.");
  const [reportData, setReportData] = useState("Moteur equation-balancer 1.0.0 (BigInt RREF) · masses atomiques PubChem/IUPAC.");
  const [reportObs, setReportObs] = useState("Coefficients entiers exacts : 4 Fe + 3 O2 -> 2 Fe2O3.");
  const [reportLimits, setReportLimits] = useState(
    "L'équilibrage vérifie uniquement la conservation des atomes et ne prouve pas la faisabilité thermodynamique ni cinétique.",
  );

  const reportMarkdown = useMemo(
    () =>
      buildReportDraft({
        title: reportTitle,
        domain: reportDomain,
        objective: reportObjective,
        dataUsed: reportData,
        observations: reportObs,
        limitations: reportLimits,
      }),
    [reportTitle, reportDomain, reportObjective, reportData, reportObs, reportLimits],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return SCIENTIFIC_GLOSSARY_ALL.filter((entry: GlossaryEntry) => {
      if (glossaryCategory !== "all" && entry.category !== glossaryCategory) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.levels[level].toLowerCase().includes(q) ||
        entry.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [glossaryQuery, glossaryCategory, level]);

  const currentQuestion = QUIZ_BANK[quizIndex] ?? QUIZ_BANK[0]!;

  async function submitQuery(textToAsk: string) {
    const clean = textToAsk.trim();
    if (!clean || running) return;
    setRunning(true);
    try {
      const res = await assistantEngine.run({ query: clean, level });
      const turn: ConversationTurn = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        query: clean,
        level,
        ok: res.ok,
        error: res.ok ? undefined : res.error,
        answer: res.ok ? res.value : undefined,
        metadata: res.metadata,
      };

      if (res.ok && remoteEnabled) {
        const remote = await optionalRemoteReformulate(clean, level, res.value, {
          endpointUrl: remoteEndpoint,
          model: remoteModel,
          apiKey: remoteApiKey,
        });
        if (remote.ok) turn.remoteReformulation = remote.text;
        else turn.remoteError = remote.error;
      }

      setTurns((prev) => [turn, ...prev].slice(0, 15));
    } finally {
      setRunning(false);
    }
  }

  async function saveTurnReport(turn: ConversationTurn) {
    if (!turn.ok || !turn.answer) return;
    await labReportsStore.save({
      kind: "assistant",
      title: `NEXUS AI : ${turn.answer.title}`,
      summary: `${d.assistant.levels[turn.level]} — ${turn.answer.summary.slice(0, 140)}`,
      observations: `Requête : ${turn.query}\nRéponse : ${turn.answer.summary}`,
      engineId: turn.metadata.engine,
      engineVersion: turn.metadata.engineVersion,
    });
    toast.push(d.assistant.savedJournal, "ok");
  }

  function chooseAnswer(choiceIdx: number) {
    if (selectedChoice !== null) return;
    setSelectedChoice(choiceIdx);
    if (!quizAnsweredIds.includes(currentQuestion.id)) {
      setQuizAnsweredIds((prev) => [...prev, currentQuestion.id]);
      if (choiceIdx === currentQuestion.correctIndex) {
        setQuizCorrectCount((c) => c + 1);
      }
    }
  }

  function nextQuestion() {
    setSelectedChoice(null);
    setQuizIndex((i) => (i + 1) % QUIZ_BANK.length);
  }

  /**
   * Copie du compte rendu avec repli explicite : `navigator.clipboard` peut être absent
   * (contexte non sécurisé, navigateur ancien). L'ancien code enchaînait `.then()` sur un
   * `undefined` et levait une TypeError muette, sans aucun retour à l'utilisateur.
   */
  async function copyReport() {
    if (typeof navigator === "undefined" || !navigator.clipboard) {
      toast.push("Copie indisponible dans ce navigateur : utilisez « Exporter .md ».", "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(reportMarkdown);
      toast.push("Compte rendu copié.", "ok");
    } catch {
      toast.push(d.status.error, "error");
    }
  }

  function downloadReportMd() {
    downloadText("nexus-lab-compte-rendu.md", reportMarkdown, "text/markdown");
  }

  async function saveReportAsProject() {
    const res = await projectStore.create({
      title: reportTitle.trim() || "Compte rendu NEXUS LAB",
      description: reportDomain.trim(),
      notes: reportMarkdown,
    });
    if (res.ok) toast.push(`Projet créé : ${res.value.title}`, "ok");
    else toast.push(res.error, "error");
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{d.assistant.kicker}</div>
          <h1>{d.assistant.title}</h1>
          <p>{d.assistant.subtitle}</p>
        </div>
        <div className="row">
          <Badge tone="ok">{d.status.installed}</Badge>
          <Badge tone="cy">L1 + Glossaire hors ligne</Badge>
        </div>
      </header>

      <Notice kind="info">{d.assistant.safetyBanner}</Notice>

      <div className="assistant-tabs" role="tablist" aria-label={d.assistant.title} style={{ marginTop: 14 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "qa"}
          className="assistant-tab"
          onClick={() => setTab("qa")}
        >
          <Icon name="bot" size={16} /> {d.assistant.tabQa}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "glossary"}
          className="assistant-tab"
          onClick={() => setTab("glossary")}
        >
          <Icon name="book" size={16} /> {d.assistant.tabGlossary}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "practice"}
          className="assistant-tab"
          onClick={() => setTab("practice")}
        >
          <Icon name="check" size={16} /> {d.assistant.tabPractice}
        </button>
      </div>

      {tab === "qa" && (
        <div className="stack">
          <Panel title={d.assistant.queryLabel} className="stack">
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void submitQuery(query);
              }}
            >
              <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
                <div style={{ flex: "1 1 320px" }}>
                  <label htmlFor="assistant-query-input" className="small mut" style={{ display: "block", marginBottom: 4 }}>
                    {d.assistant.queryLabel}
                  </label>
                  <input
                    id="assistant-query-input"
                    className="input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={d.assistant.queryPlaceholder}
                  />
                </div>
                <div style={{ minWidth: 165 }}>
                  <label htmlFor="assistant-level-select" className="small mut" style={{ display: "block", marginBottom: 4 }}>
                    {d.assistant.levelLabel}
                  </label>
                  <select
                    id="assistant-level-select"
                    className="input"
                    value={level}
                    onChange={(e) => setLevel(e.target.value as PedagogicalLevel)}
                  >
                    <option value="discovery">{d.assistant.levels.discovery}</option>
                    <option value="lycee">{d.assistant.levels.lycee}</option>
                    <option value="superieur">{d.assistant.levels.superieur}</option>
                  </select>
                </div>
                <button type="submit" className="btn btn--primary" disabled={running}>
                  <Icon name="bot" size={16} /> {d.assistant.askAction}
                </button>
              </div>
            </form>

            <div>
              <div className="small mut" style={{ marginBottom: 6 }}>
                Exemples vérifiables hors ligne :
              </div>
              <div className="assistant-examples">
                {EXAMPLE_QUERIES.map((ex) => (
                  <button
                    key={ex.query}
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      setQuery(ex.query);
                      void submitQuery(ex.query);
                    }}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <details>
              <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>
                {d.assistant.remote.summary}
              </summary>
              <div className="stack" style={{ marginTop: 10 }}>
                {!online ? (
                  <Notice kind="warn">{d.assistant.remote.offlineWarning}</Notice>
                ) : (
                  <Notice kind="info">{d.assistant.remote.onlineHint}</Notice>
                )}
                <label className="row small" style={{ cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={remoteEnabled}
                    disabled={!online}
                    onChange={(e) => setRemoteEnabled(e.target.checked)}
                  />
                  <span>{d.assistant.remote.enableLabel}</span>
                </label>
                {remoteEnabled && online && (
                  <div className="grid-2">
                    <div>
                      <label htmlFor="remote-endpoint" className="small mut">
                        {d.assistant.remote.endpointLabel}
                      </label>
                      <input
                        id="remote-endpoint"
                        className="input"
                        value={remoteEndpoint}
                        onChange={(e) => setRemoteEndpoint(e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="remote-model" className="small mut">
                        {d.assistant.remote.modelLabel}
                      </label>
                      <input
                        id="remote-model"
                        className="input"
                        value={remoteModel}
                        onChange={(e) => setRemoteModel(e.target.value)}
                      />
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <label htmlFor="remote-apikey" className="small mut">
                        {d.assistant.remote.apiKeyLabel}
                      </label>
                      <input
                        id="remote-apikey"
                        type="password"
                        className="input"
                        autoComplete="off"
                        value={remoteApiKey}
                        onChange={(e) => setRemoteApiKey(e.target.value)}
                        placeholder="sk-…"
                      />
                    </div>
                  </div>
                )}
              </div>
            </details>
          </Panel>

          {turns.length > 0 && (
            <div className="row between">
              <strong className="small mut">Échanges récents ({turns.length})</strong>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setTurns([])}>
                <Icon name="trash" size={14} /> {d.assistant.clearHistory}
              </button>
            </div>
          )}

          <div className="assistant-thread">
            {turns.map((turn) => (
              <article key={turn.id} className={`assistant-turn ${!turn.ok ? "assistant-turn--blocked" : ""}`}>
                <div className="assistant-turn__query row between">
                  <span>
                    Question : <strong>{turn.query}</strong> · Niveau : {d.assistant.levels[turn.level]}
                  </span>
                  {turn.ok && turn.answer ? (
                    <Badge tone={turn.answer.epistemicTag === "out-of-scope" ? "am" : "cy"}>
                      {d.assistant.epistemicLabels[turn.answer.epistemicTag]}
                    </Badge>
                  ) : (
                    <Badge tone="am">Requête refusée (sécurité)</Badge>
                  )}
                </div>

                {!turn.ok ? (
                  <Notice kind="warn">{turn.error}</Notice>
                ) : turn.answer ? (
                  <div>
                    <h2 style={{ margin: "0 0 6px" }}>{turn.answer.title}</h2>
                    <p style={{ margin: 0 }}>{turn.answer.summary}</p>

                    <div className="assistant-sections">
                      {turn.answer.sections.map((sec) => (
                        <div key={sec.heading} className={`assistant-section assistant-section--${sec.kind}`}>
                          <strong className="small">{sec.heading}</strong>
                          <div className="small" style={{ marginTop: 4 }}>
                            {sec.body}
                          </div>
                        </div>
                      ))}
                    </div>

                    {turn.remoteReformulation && (
                      <div className="assistant-section assistant-section--model" style={{ marginTop: 10 }}>
                        <strong className="small">Reformulation IA distante (encadrée sur contexte local)</strong>
                        <div className="small" style={{ marginTop: 4 }}>
                          {turn.remoteReformulation}
                        </div>
                      </div>
                    )}
                    {turn.remoteError && (
                      <div style={{ marginTop: 10 }}>
                        <Notice kind="warn">{turn.remoteError}</Notice>
                      </div>
                    )}

                    {(turn.answer.citations.length > 0 || turn.answer.suggestedRoutes.length > 0) && (
                      <div className="assistant-citations">
                        {turn.answer.citations.map((cit, idx) => (
                          <Badge key={`${cit.label}-${idx}`} tone="vio" title={`${cit.source} (${cit.status})`}>
                            {cit.label} · {cit.source}
                          </Badge>
                        ))}
                        {turn.answer.suggestedRoutes.map((rt) => (
                          <Link key={rt.to + rt.label} to={rt.to} className="btn btn--sm">
                            {rt.label} →
                          </Link>
                        ))}
                        <button type="button" className="btn btn--sm" onClick={() => void saveTurnReport(turn)}>
                          <Icon name="check" size={14} /> {d.assistant.saveToJournal}
                        </button>
                      </div>
                    )}

                    <div style={{ marginTop: 10 }}>
                      <CalculationMeta meta={turn.metadata} />
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === "glossary" && (
        <div className="stack">
          <Panel title="Glossaire scientifique & limites des modèles (100 % hors ligne)">
            <div className="row" style={{ flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 240px" }}>
                <label htmlFor="glossary-search" className="small mut">
                  Filtrer les concepts
                </label>
                <input
                  id="glossary-search"
                  className="input"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                  placeholder="Ex. APF, stéréochimie, pH, Bohr, Michaelis…"
                />
              </div>
              <div>
                <label htmlFor="glossary-cat" className="small mut">
                  Domaine
                </label>
                <select
                  id="glossary-cat"
                  className="input"
                  value={glossaryCategory}
                  onChange={(e) => setGlossaryCategory(e.target.value)}
                >
                  <option value="all">Tous les domaines</option>
                  <option value="atomes">Atomes</option>
                  <option value="molecules">Molécules</option>
                  <option value="reactions">Réactions & Labo</option>
                  <option value="materiaux">Matériaux</option>
                  <option value="biolab">BioLab</option>
                  <option value="methode">Méthode & Niveaux</option>
                </select>
              </div>
              <div>
                <label htmlFor="glossary-level" className="small mut">
                  {d.assistant.levelLabel}
                </label>
                <select
                  id="glossary-level"
                  className="input"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as PedagogicalLevel)}
                >
                  <option value="discovery">{d.assistant.levels.discovery}</option>
                  <option value="lycee">{d.assistant.levels.lycee}</option>
                  <option value="superieur">{d.assistant.levels.superieur}</option>
                </select>
              </div>
            </div>
          </Panel>

          <div className="assistant-glossary-grid">
            {filteredGlossary.map((entry) => (
              <Panel key={entry.id} title={entry.term} className="stack">
                <div className="row between">
                  <Badge tone="cy">{entry.category}</Badge>
                  {entry.symbolOrFormula && <code className="small">{entry.symbolOrFormula}</code>}
                </div>
                <p className="small" style={{ margin: 0 }}>
                  {entry.levels[level]}
                </p>
                {entry.unit && (
                  <div className="small mut">
                    Unités : <strong>{entry.unit}</strong>
                  </div>
                )}
                <div className="assistant-section assistant-section--limit">
                  <strong className="small">Limites</strong>
                  <div className="small">{entry.limits}</div>
                </div>
                <div className="row between small mut">
                  <span>{entry.source}</span>
                  {entry.route && (
                    <Link to={entry.route} className="btn btn--sm">
                      Ouvrir →
                    </Link>
                  )}
                </div>
              </Panel>
            ))}
          </div>
        </div>
      )}

      {tab === "practice" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <Panel title={`Entraînement sourcé (${quizIndex + 1}/${QUIZ_BANK.length})`} className="stack">
            <div className="row between">
              <Badge tone="vio">{currentQuestion.domain}</Badge>
              <span className="small mono mut">
                Réussites : {quizCorrectCount}/{quizAnsweredIds.length || 0}
              </span>
            </div>
            <strong>{currentQuestion.prompt}</strong>
            <div className="assistant-quiz-choices">
              {currentQuestion.choices.map((choice, idx) => {
                const isSelected = selectedChoice === idx;
                const isCorrect = selectedChoice !== null && idx === currentQuestion.correctIndex;
                const isWrong = isSelected && idx !== currentQuestion.correctIndex;
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={selectedChoice !== null}
                    className={`assistant-quiz-choice ${
                      isCorrect
                        ? "assistant-quiz-choice--correct"
                        : isWrong
                          ? "assistant-quiz-choice--wrong"
                          : isSelected
                            ? "assistant-quiz-choice--selected"
                            : ""
                    }`}
                    onClick={() => chooseAnswer(idx)}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>

            {selectedChoice !== null && (
              <div className="stack">
                <Notice kind={selectedChoice === currentQuestion.correctIndex ? "info" : "warn"}>
                  {currentQuestion.explanation}
                </Notice>
                <div className="row between small">
                  <span className="mut">
                    Source : {currentQuestion.citation.label} ({currentQuestion.citation.source})
                  </span>
                  {currentQuestion.citation.route && (
                    <Link to={currentQuestion.citation.route}>Vérifier dans le module →</Link>
                  )}
                </div>
              </div>
            )}

            <div className="row between">
              <button type="button" className="btn btn--primary btn--sm" onClick={nextQuestion}>
                <Icon name="refresh" size={14} /> Question suivante
              </button>
            </div>
          </Panel>

          <Panel title="Aide à la rédaction de compte rendu (Markdown)" className="stack">
            <div className="stack">
              <label className="small mut" htmlFor="rep-title">
                Titre du compte rendu
              </label>
              <input id="rep-title" className="input" value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} />

              <label className="small mut" htmlFor="rep-domain">
                Domaine & module
              </label>
              <input id="rep-domain" className="input" value={reportDomain} onChange={(e) => setReportDomain(e.target.value)} />

              <label className="small mut" htmlFor="rep-obj">
                Objectif et question étudiée
              </label>
              <textarea id="rep-obj" className="input" rows={2} value={reportObjective} onChange={(e) => setReportObjective(e.target.value)} />

              <label className="small mut" htmlFor="rep-data">
                Données, sources & moteurs utilisés
              </label>
              <textarea id="rep-data" className="input" rows={2} value={reportData} onChange={(e) => setReportData(e.target.value)} />

              <label className="small mut" htmlFor="rep-obs">
                Résultats & observations (avec unités)
              </label>
              <textarea id="rep-obs" className="input" rows={3} value={reportObs} onChange={(e) => setReportObs(e.target.value)} />

              <label className="small mut" htmlFor="rep-lim">
                Hypothèses & limites identifiées
              </label>
              <textarea id="rep-lim" className="input" rows={2} value={reportLimits} onChange={(e) => setReportLimits(e.target.value)} />
            </div>

            <div className="assistant-report-preview" aria-label="Aperçu Markdown">
              {reportMarkdown}
            </div>

            <div className="row" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() =>
                  void copyReport()
                }
              >
                <Icon name="copy" size={14} /> Copier Markdown
              </button>
              <button type="button" className="btn btn--sm" onClick={downloadReportMd}>
                <Icon name="download" size={14} /> Exporter .md
              </button>
              <button type="button" className="btn btn--primary btn--sm" onClick={() => void saveReportAsProject()}>
                <Icon name="folder" size={14} /> Créer un projet avec ce texte
              </button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
