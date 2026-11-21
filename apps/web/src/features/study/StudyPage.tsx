/**
 * Page « Étude » — parcours guidés et défis (0.13).
 *
 * Principe : une étape = un geste dans un outil réel, puis une question dont la réponse se lit dans
 * le résultat du calcul. Le verdict est recalculé par la fonction `check` du moteur, jamais comparé à
 * un texte figé — on ne peut donc pas réussir en devinant.
 *
 * Aucune progression n'est stockée : le parcours se reprend où l'on veut, et rien ne « note » l'élève.
 * C'est un choix pour un usage scolaire : pas de trace, pas de comparaison entre élèves.
 */
import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  STUDY_LEVELS,
  STUDY_PATHS,
  studyPathById,
  type StudyChallenge,
  type StudyLevel,
} from "@nexus-lab/physics-engine";
import { Icon, type IconName } from "@/components/Icon";
import { Badge, Notice, Panel, useToast } from "@/components/ui";
import { useDict } from "@/i18n";
import { usePreferences } from "@/app/PreferencesContext";
import "./study.css";

/* --------------------------------------------------------------------------
 * Choix du niveau de lecture
 * ------------------------------------------------------------------------ */

function LevelPicker({ onPick }: { onPick: (level: StudyLevel) => void }) {
  const d = useDict();
  const s = d.study;
  return (
    <Panel title={s.levelTitle} notch>
      <p className="small mut" style={{ marginTop: 0 }}>
        {s.levelIntro}
      </p>
      <div className="study-levels">
        {STUDY_LEVELS.map((l) => (
          <button key={l.id} type="button" className="study-level" onClick={() => onPick(l.id)}>
            <strong>{l.label}</strong>
            <span className="mut small">{l.hint}</span>
          </button>
        ))}
      </div>
      <p className="small mut" style={{ marginBottom: 0 }}>
        {s.levelChangeHint}
      </p>
    </Panel>
  );
}

/* --------------------------------------------------------------------------
 * Liste des parcours
 * ------------------------------------------------------------------------ */

function PathList() {
  const d = useDict();
  const s = d.study;
  const { prefs, update } = usePreferences();

  if (!prefs.studyLevel) {
    return <LevelPicker onPick={(level) => void update({ studyLevel: level, studyMode: true })} />;
  }

  return (
    <div className="stack">
      <Notice kind="info">
        <span>
          {s.listBanner}{" "}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => void update({ studyLevel: null })}
          >
            {s.changeLevelAction}
          </button>
        </span>
      </Notice>

      <div className="study-paths">
        {STUDY_PATHS.map((path) => (
          <Link key={path.id} to={`/etude/${path.id}`} className="study-path-card">
            <div className="row between" style={{ marginBottom: 8 }}>
              <Icon name={path.icon as IconName} size={22} />
              <span className="small mut">
                {path.minutes} min · {path.steps.length} {s.stepsWord}
              </span>
            </div>
            <h3 style={{ margin: "0 0 6px" }}>{path.title}</h3>
            <p className="small mut" style={{ margin: "0 0 10px" }}>
              {path.hook}
            </p>
            <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
              {path.subjects.map((sub) => (
                <Badge key={sub} tone="cy">
                  {sub}
                </Badge>
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * Une étape : lecture, outil, défi
 * ------------------------------------------------------------------------ */

function ChallengeBox({ challenge, stepId }: { challenge: StudyChallenge; stepId: string }) {
  const d = useDict();
  const s = d.study.challenge;
  const [raw, setRaw] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [verdict, setVerdict] = useState<"ok" | "ko" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function submit() {
    const value = Number(raw.replace(",", ".").trim());
    if (raw.trim() === "") {
      setMessage(s.empty);
      return;
    }
    const result = challenge.check(value);
    if (result === null) {
      setVerdict("ok");
      setMessage(null);
    } else {
      setVerdict("ko");
      setMessage(result);
      setAttempts((n) => n + 1);
    }
  }

  const showSolution = attempts >= 2;

  return (
    <div className="study-challenge">
      <div className="kicker">{s.title}</div>
      <p className="study-challenge__prompt">{challenge.prompt}</p>
      <div className="study-challenge__form">
        <label htmlFor={`ch-${stepId}`} className="sr-only">
          {challenge.prompt}
        </label>
        <input
          id={`ch-${stepId}`}
          className="input"
          inputMode="decimal"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setVerdict(null);
            setMessage(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder="0"
        />
        <span className="mono small mut">{challenge.unit}</span>
        <button type="button" className="btn btn--primary btn--sm" onClick={submit}>
          {s.checkAction}
        </button>
      </div>

      {verdict === "ok" && (
        <p className="study-verdict study-verdict--ok" role="status">
          <Icon name="check" size={16} /> {s.correct}
        </p>
      )}
      {verdict === "ko" && message && (
        <p className="study-verdict study-verdict--ko" role="status">
          <Icon name="x" size={16} /> {message}
        </p>
      )}

      {verdict !== "ok" && (
        <details className="study-hint">
          <summary>{s.hintLabel}</summary>
          <p className="small" style={{ margin: "6px 0 0" }}>
            {challenge.hint}
          </p>
        </details>
      )}

      {(showSolution || verdict === "ok") && (
        <details className="study-hint" open={verdict === "ok"}>
          <summary>{s.solutionLabel}</summary>
          <p className="small" style={{ margin: "6px 0 0" }}>
            {challenge.solution}
          </p>
        </details>
      )}
    </div>
  );
}

function StepView({ pathId, index }: { pathId: string; index: number }) {
  const d = useDict();
  const s = d.study;
  const { prefs } = usePreferences();
  const toast = useToast();
  const path = studyPathById(pathId)!;
  const step = path.steps[index]!;
  const level = (prefs.studyLevel ?? "adulte") as StudyLevel;
  const next = path.steps[index + 1];

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <Link to={`/etude/${path.id}`} className="btn btn--sm">
          <Icon name="chevron-left" size={14} /> {s.backToPath}
        </Link>
        <span className="small mut">
          {s.stepWord} {index + 1} / {path.steps.length}
        </span>
      </div>

      <Panel title={step.title} notch>
        <p className="study-body">{step.body[level]}</p>

        <div className="study-watch">
          <strong className="small">{s.watchLabel}</strong>
          <p className="small" style={{ margin: "4px 0 0" }}>
            {step.watchFor}
          </p>
        </div>

        {step.target && (
          <div style={{ marginTop: 12 }}>
            <Link
              className="btn btn--sm"
              to={{ pathname: step.target.route, search: toQuery(step.target.query) }}
            >
              <Icon name="chevron-right" size={14} /> {step.target.actionLabel}
            </Link>
          </div>
        )}

        {step.challenge && (
          <div style={{ marginTop: 16 }}>
            <ChallengeBox challenge={step.challenge} stepId={`${path.id}-${step.id}`} />
          </div>
        )}

        <div className="row" style={{ marginTop: 16, justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => toast.push(s.noScoreNote, "ok")}
          >
            <Icon name="book" size={14} /> {s.saveNoteHint}
          </button>
          {next ? (
            <Link className="btn btn--primary btn--sm" to={`/etude/${path.id}/${index + 1}`}>
              {s.nextAction} <Icon name="chevron-right" size={14} />
            </Link>
          ) : (
            <Link className="btn btn--primary btn--sm" to={`/etude/${path.id}`}>
              <Icon name="check" size={14} /> {s.finishAction}
            </Link>
          )}
        </div>
      </Panel>
    </div>
  );
}

/** Construit la chaîne de requête, en ignorant un objet vide. */
function toQuery(query?: Record<string, string>): string {
  if (!query || Object.keys(query).length === 0) return "";
  return `?${new URLSearchParams(query).toString()}`;
}

/* --------------------------------------------------------------------------
 * Détail d'un parcours : sommaire ou étape
 * ------------------------------------------------------------------------ */

function PathDetail({ pathId, stepIndex }: { pathId: string; stepIndex?: number }) {
  const d = useDict();
  const s = d.study;
  const path = studyPathById(pathId);

  if (!path) {
    return (
      <Notice kind="warn">
        {s.unknownPath} <Link to="/etude">{s.backToList}</Link>
      </Notice>
    );
  }

  if (stepIndex !== undefined && path.steps[stepIndex]) {
    return <StepView pathId={pathId} index={stepIndex} />;
  }

  return (
    <div className="stack">
      <Link to="/etude" className="btn btn--sm">
        <Icon name="chevron-left" size={14} /> {s.backToList}
      </Link>
      <Panel title={path.title} notch>
        <p style={{ marginTop: 0 }}>{path.hook}</p>
        <div className="row" style={{ flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {path.subjects.map((sub) => (
            <Badge key={sub} tone="cy">
              {sub}
            </Badge>
          ))}
          <Badge>
            {path.minutes} min · {path.steps.length} {s.stepsWord}
          </Badge>
        </div>
        <ol className="study-steps">
          {path.steps.map((step, i) => (
            <li key={step.id}>
              <Link to={`/etude/${path.id}/${i}`}>{step.title}</Link>
            </li>
          ))}
        </ol>
        <Link className="btn btn--primary btn--sm" to={`/etude/${path.id}/0`}>
          <Icon name="chevron-right" size={14} /> {s.startAction}
        </Link>
      </Panel>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------ */

export default function StudyPage() {
  const d = useDict();
  const s = d.study;
  const params = useParams();
  const [search] = useSearchParams();

  const pathId = params.pathId;
  const stepParam = params.stepIndex ?? search.get("step");
  const stepIndex = useMemo(() => {
    if (stepParam === null || stepParam === undefined) return undefined;
    const n = Number(stepParam);
    return Number.isInteger(n) && n >= 0 ? n : undefined;
  }, [stepParam]);

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <div className="kicker">{s.kicker}</div>
          <h1>{pathId ? s.title : s.title}</h1>
          <p>{s.subtitle}</p>
        </div>
        <Badge tone="ok">{d.status.available}</Badge>
      </header>

      {pathId ? <PathDetail pathId={pathId} stepIndex={stepIndex} /> : <PathList />}
    </div>
  );
}
