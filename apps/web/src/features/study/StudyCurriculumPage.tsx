/**
 * Étude — page d'accueil du programme.
 *
 * Affiche la hiérarchie réelle du contenu : domaine → chapitre → leçon. Les domaines déclarés mais
 * sans contenu rédigé sont affichés **comme tels**, avec la mention « à venir ».
 *
 * Pourquoi afficher du vide plutôt que de le cacher : un élève qui voit « 4 domaines » et n'en trouve
 * qu'un rempli croira à un bug. Un élève qui lit « contenu en préparation » sait ce qui l'attend. Et
 * pour le développeur, c'est une feuille de route visible sans ouvrir le dépôt.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GRADE_LABELS, domainsForGrade, type GradeLevel } from "@nexus-lab/study-content";
import { Badge, Panel } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { useDict } from "@/i18n";
import { listProgress, type StudyProgressEntry } from "@/storage/studyProgress";
import "./studyProgram.css";

const GRADES: GradeLevel[] = ["seconde", "premiere", "terminale"];

export function StudyCurriculumPage() {
  const d = useDict();
  const s = d.study.program;
  const [grade, setGrade] = useState<GradeLevel>("seconde");
  const [progress, setProgress] = useState<StudyProgressEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    void listProgress().then((rows) => {
      if (!cancelled) setProgress(rows);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const domains = domainsForGrade(grade);
  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));

  return (
    <div className="stack">
      <div className="kicker">{s.kicker}</div>

      <Panel title={s.title} notch className="stack">
        <p className="mut small" style={{ marginTop: 0 }}>
          {s.intro}
        </p>

        <div className="seg" role="tablist" aria-label={s.gradeLabel}>
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={grade === g}
              className={`btn btn--sm ${grade === g ? "btn--primary" : ""}`}
              onClick={() => setGrade(g)}
            >
              {GRADE_LABELS[g]}
            </button>
          ))}
        </div>

        {grade !== "seconde" && (
          <p className="small mut" style={{ margin: 0 }}>
            {s.gradeNotReady}
          </p>
        )}
      </Panel>

      {domains.map((domain) => {
        const lessonCount = domain.chapters.reduce((n, c) => n + c.lessons.length, 0);
        return (
          <Panel key={domain.id} title={domain.title} className="stack">
            <p className="small mut" style={{ marginTop: 0 }}>
              {domain.goal}
            </p>

            {lessonCount === 0 ? (
              <p className="small mut" style={{ margin: 0 }}>
                <Badge>{s.soonBadge}</Badge> {s.soonHint}
              </p>
            ) : (
              <ul className="study-program__list">
                {domain.chapters.map((chapter) =>
                  chapter.lessons.map((lesson) => {
                    const p = byLesson.get(lesson.id);
                    const solved = p?.solvedExerciseIds.length ?? 0;
                    return (
                      <li key={lesson.id} className="study-program__item">
                        <Link to={`/etude/lecon/${lesson.id}`} className="study-program__link">
                          <span className="study-program__icon" aria-hidden="true">
                            <Icon name="book" size={16} />
                          </span>
                          <span className="study-program__text">
                            <strong>{lesson.title}</strong>
                            <span className="mut small">
                              {chapter.title} · {lesson.minutes} min · {lesson.exercises.length}{" "}
                              {s.exercisesWord}
                            </span>
                          </span>
                          <span className="study-program__status">
                            {p?.completed ? (
                              <Badge tone="ok">{s.doneLabel}</Badge>
                            ) : solved > 0 ? (
                              <Badge tone="am">
                                {solved}/{lesson.exercises.length}
                              </Badge>
                            ) : (
                              <Badge>{s.todoLabel}</Badge>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  }),
                )}
              </ul>
            )}
          </Panel>
        );
      })}

      <Panel title={s.aboutTitle} className="stack">
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>{s.about1}</li>
          <li>{s.about2}</li>
          <li>{s.about3}</li>
        </ul>
        <p className="small mut" style={{ margin: 0 }}>
          {s.aboutSource}
        </p>
      </Panel>
    </div>
  );
}

export default StudyCurriculumPage;
