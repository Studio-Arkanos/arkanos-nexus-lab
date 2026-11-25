/**
 * Progression pédagogique d'Étude — stockée **localement**, jamais transmise.
 *
 * ## Décision de conception
 *
 * Le brief demande de mémoriser la progression, et mentionne Supabase. On commence par le local, pour
 * trois raisons :
 *
 * 1. Le brief lui-même (§10) exige qu'un cours déjà disponible se consulte **sans connexion**. Une
 *    progression qui exigerait le réseau contredirait cette règle dès la première leçon.
 * 2. Aucune donnée personnelle ne sort de l'appareil. Un élève mineur n'a pas à voir ses résultats
 *    d'exercices transiter par un serveur pour utiliser un manuel.
 * 3. La synchronisation distante est une **migration** : elle demande une validation explicite, et
 *    elle n'apporte rien tant qu'il n'y a qu'une leçon.
 *
 * ## Ce qui n'est pas stocké
 *
 * Aucun identifiant d'élève, aucune note, aucun classement. Le modèle ne le permet pas : il n'y a pas
 * de champ pour cela. Ce n'est pas un oubli, c'est une contrainte qu'on s'impose.
 */
import { getDb, isIndexedDbAvailable, type StudyProgressEntry } from "./db";

export type { StudyProgressEntry };

export function emptyProgress(lessonId: string): StudyProgressEntry {
  const now = new Date().toISOString();
  return {
    lessonId,
    lastSectionId: null,
    solvedExerciseIds: [],
    attempts: {},
    startedAt: now,
    updatedAt: now,
    completed: false,
  };
}

export async function getProgress(lessonId: string): Promise<StudyProgressEntry> {
  if (!isIndexedDbAvailable()) return emptyProgress(lessonId);
  try {
    const db = await getDb();
    const row = await db.get("studyProgress", lessonId);
    return row ?? emptyProgress(lessonId);
  } catch {
    // Un stockage indisponible (navigation privée, quota, navigateur ancien) ne doit jamais empêcher
    // de lire une leçon. On dégrade vers une progression éphémère.
    return emptyProgress(lessonId);
  }
}

export async function listProgress(): Promise<StudyProgressEntry[]> {
  if (!isIndexedDbAvailable()) return [];
  try {
    const db = await getDb();
    const rows = await db.getAllFromIndex("studyProgress", "by-updated");
    return rows.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  } catch {
    return [];
  }
}

/** Enregistre une tentative. Renvoie l'état à jour, y compris en cas d'échec de stockage. */
export async function recordAttempt(
  lessonId: string,
  exerciseId: string,
  correct: boolean,
  totalExercises: number,
  sectionId?: string,
): Promise<StudyProgressEntry> {
  const current = await getProgress(lessonId);
  const attempts = { ...current.attempts, [exerciseId]: (current.attempts[exerciseId] ?? 0) + 1 };
  const solved = new Set(current.solvedExerciseIds);
  if (correct) solved.add(exerciseId);
  const next: StudyProgressEntry = {
    ...current,
    attempts,
    solvedExerciseIds: [...solved],
    lastSectionId: sectionId ?? current.lastSectionId,
    updatedAt: new Date().toISOString(),
    completed: totalExercises > 0 && solved.size >= totalExercises,
  };
  await save(next);
  return next;
}

export async function markSection(lessonId: string, sectionId: string): Promise<StudyProgressEntry> {
  const current = await getProgress(lessonId);
  const next: StudyProgressEntry = {
    ...current,
    lastSectionId: sectionId,
    updatedAt: new Date().toISOString(),
  };
  await save(next);
  return next;
}

async function save(entry: StudyProgressEntry): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await getDb();
    await db.put("studyProgress", entry);
  } catch {
    /* dégradation silencieuse : la progression ne doit jamais bloquer la lecture */
  }
}

export async function clearProgress(lessonId: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await getDb();
    await db.delete("studyProgress", lessonId);
  } catch {
    /* idem */
  }
}
