/**
 * Étude — page de leçon.
 *
 * Structure : accroche → sections par niveau de lecture → exercices corrigés par calcul → références.
 *
 * ## Le point important : la correction est calculée à l'affichage
 *
 * Aucun énoncé ne contient sa réponse. La valeur attendue est produite par `expectedAnswer`, qui
 * appelle les moteurs réels. Si un exercice du contenu est incohérent, l'interface affiche une erreur
 * de correction plutôt qu'une réponse fausse — on préfère ça à un élève qui apprend une erreur.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  lessonById,
  READING_LEVEL_LABELS,
  type Exercise,
  type Lesson,
  type ReadingLevel,
} from "@nexus-lab/study-content";
import { Badge, Notice, Panel, useToast } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { useDict } from "@/i18n";
import { usePreferences } from "@/app/PreferencesContext";
import { elementRepository } from "@/scientific/elementRepository";
import { expectedAnswer, isAnswerCorrect, type CheckResult } from "./exerciseChecker";
import { getProgress, recordAttempt, type StudyProgressEntry } from "@/storage/studyProgress";
import "./studyProgram.css";

/**
 * Les préférences stockent déjà `college | lycee | adulte | null`, exactement le vocabulaire du
 * contenu pédagogique. Aucune conversion n'est nécessaire — et en inventer une aurait créé deux
 * vocabulaires à maintenir pour la même notion.
 */
function readingLevelOf(pref: string | null): ReadingLevel {
  return pref === "college" || pref === "adulte" ? pref : "lycee";
}

export function StudyLessonPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const d = useDict();
  const s = d.study.lesson;
  const lesson = lessonId ? lessonById(lessonId) : null;

  if (!lesson) {
    return (
      <Panel title={s.notFoundTitle} className="stack">
        <p className="small mut" style={{ marginTop: 0 }}>
          {s.notFoundBody}
        </p>
        <Link to="/etude" className="btn btn--sm">
          <Icon name="book" size={14} /> {s.backToProgram}
        </Link>
      </Panel>
    );
  }

  return <LessonBody lesson={lesson} />;
}

function LessonBody({ lesson }: { lesson: Lesson }) {
  const d = useDict();
  const s = d.study.lesson;
  const { prefs } = usePreferences();
  const level = readingLevelOf(prefs.studyLevel);
  const [progress, setProgress] = useState<StudyProgressEntry | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getProgress(lesson.id).then((p) => {
      if (!cancelled) setProgress(p);
    });
    return () => {
      cancelled = true;
    };
  }, [lesson.id]);

  const solved = progress?.solvedExerciseIds.length ?? 0;

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <Link to="/etude" className="btn btn--sm">
          <Icon name="book" size={14} /> {s.backToProgram}
        </Link>
        <span className="row" style={{ gap: 6 }}>
          <Badge tone={level === "lycee" ? "ok" : ""}>{READING_LEVEL_LABELS[level]}</Badge>
          {progress?.completed && <Badge tone="ok">{s.completedBadge}</Badge>}
        </span>
      </div>

      <Panel title={lesson.title} notch className="stack">
        <p className="study-lesson__hook">{lesson.hook}</p>
        <p className="small mut" style={{ margin: 0 }}>
          {lesson.minutes} min · {lesson.exercises.length} {s.exercisesWord} · {s.readingHint}
        </p>
      </Panel>

      {lesson.sections.map((section) => (
        <Panel key={section.id} title={section.title} className="stack">
          <p style={{ margin: 0 }}>{section.body[level]}</p>

          {section.formula && (
            <div className="study-formula" role="math" aria-label={section.formula}>
              <code>{section.formula}</code>
              {section.formulaLegend && (
                <ul className="study-formula__legend">
                  {section.formulaLegend.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Panel>
      ))}

      {lesson.tool && (
        <Panel title={s.toolTitle} className="stack">
          <p className="small mut" style={{ marginTop: 0 }}>
            {s.toolHint}
          </p>
          <Link
            to={`${lesson.tool.route}?${new URLSearchParams(lesson.tool.query).toString()}`}
            className="btn btn--primary btn--sm"
          >
            <Icon name="flask" size={14} /> {lesson.tool.label}
          </Link>
        </Panel>
      )}

      <Panel title={s.exercisesTitle} className="stack">
        <p className="small mut" style={{ marginTop: 0 }}>
          {s.exercisesHint} {solved}/{lesson.exercises.length}
        </p>
        {lesson.exercises.map((ex, i) => (
          <ExerciseCard
            key={ex.id}
            exercise={ex}
            index={i + 1}
            total={lesson.exercises.length}
            alreadySolved={progress?.solvedExerciseIds.includes(ex.id) ?? false}
            onSolved={setProgress}
            lessonId={lesson.id}
          />
        ))}
      </Panel>

      <Panel title={s.referencesTitle} className="stack">
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          {lesson.references.map((r) => (
            <li key={r.label}>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer noopener">
                  {r.label}
                </a>
              ) : (
                r.label
              )}
            </li>
          ))}
        </ul>
        <p className="small mut" style={{ margin: 0 }}>
          {s.referencesHint}
        </p>
      </Panel>
    </div>
  );
}

function ExerciseCard({
  exercise,
  index,
  total,
  alreadySolved,
  onSolved,
  lessonId,
}: {
  exercise: Exercise;
  index: number;
  total: number;
  alreadySolved: boolean;
  onSolved: (p: StudyProgressEntry) => void;
  lessonId: string;
}) {
  const d = useDict();
  const s = d.study.lesson;
  const { push: pushToast } = useToast();
  const [value, setValue] = useState("");
  const [result, setResult] = useState<{ ok: boolean; check: CheckResult } | null>(null);
  const [showMethod, setShowMethod] = useState(false);
  const [solved, setSolved] = useState(alreadySolved);

  // La progression arrive de façon asynchrone (IndexedDB) : les cartes sont montées avant elle. Sans
  // cette synchronisation, un exercice déjà réussi au chargement précédent perdrait sa coche jusqu'à
  // ce que l'élève le refasse — exactement le genre de détail qui fait douter d'un enregistrement.
  useEffect(() => {
    if (alreadySolved) setSolved(true);
  }, [alreadySolved]);

  /** La correction est calculée une fois, à partir des moteurs — pas stockée dans l'énoncé. */
  const check = useMemo(() => {
    try {
      return { ok: true as const, value: expectedAnswer(exercise, elementRepository.symbolMap()) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
    }
  }, [exercise]);

  if (!check.ok) {
    return (
      <Notice kind="warn">
        <strong>{s.checkUnavailable}</strong>
        <p className="small" style={{ margin: "4px 0 0" }}>
          {check.error}
        </p>
      </Notice>
    );
  }

  const submit = async () => {
    const answer = Number(value.replace(",", "."));
    if (!Number.isFinite(answer)) {
      pushToast(s.enterNumber, "error");
      return;
    }
    const ok = isAnswerCorrect(answer, check.value.expected, exercise.tolerance);
    setResult({ ok, check: check.value });
    if (ok) setSolved(true);
    const next = await recordAttempt(lessonId, exercise.id, ok, total);
    onSolved(next);
  };

  return (
    <div className="study-exercise">
      <div className="study-exercise__head">
        <strong>
          {s.exerciseWord} {index}
        </strong>
        {solved && <Badge tone="ok">{s.solvedBadge}</Badge>}
      </div>
      <p style={{ margin: "6px 0" }}>{exercise.prompt}</p>

      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <input
          className="input"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={s.answerLabel}
          style={{ maxWidth: 160 }}
        />
        <span className="mut small">{exercise.unit}</span>
        <button type="button" className="btn btn--sm btn--primary" onClick={() => void submit()}>
          {s.checkAction}
        </button>
        <button type="button" className="btn btn--sm" onClick={() => setShowMethod((v) => !v)}>
          {showMethod ? s.hideMethod : s.showMethod}
        </button>
      </div>

      {result && (
        <div className={`study-exercise__result ${result.ok ? "is-ok" : "is-ko"}`}>
          <strong>{result.ok ? s.correct : s.incorrect}</strong>
          {!result.ok && (
            <p className="small" style={{ margin: "4px 0 0" }}>
              {s.expectedWas} <strong>{result.check.expected}</strong> {result.check.unit}.{" "}
              {exercise.hint}
            </p>
          )}
          {result.ok && (
            <p className="small" style={{ margin: "4px 0 0" }}>
              {result.check.working}
            </p>
          )}
        </div>
      )}

      {showMethod && (
        <div className="study-exercise__method">
          <div className="small">
            <strong>{s.methodLabel}</strong> {exercise.method}
          </div>
          {check.value.detail && (
            <ul className="small" style={{ margin: "4px 0 0", paddingLeft: 18 }}>
              {check.value.detail.map((row) => (
                <li key={`${row.label}-${row.value}`}>
                  {row.label} : {row.value}
                </li>
              ))}
            </ul>
          )}
          <p className="small mut" style={{ margin: "4px 0 0" }}>
            {s.methodComputed}
          </p>
        </div>
      )}
    </div>
  );
}

export default StudyLessonPage;
