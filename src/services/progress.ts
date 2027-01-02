import { LearningRecord, Lesson, ModuleCategory, StudentProfile } from '../types/database';

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Days in a row with at least one activity, ending today or yesterday. */
export function streakDays(records: LearningRecord[], now = new Date()): number {
  const days = new Set(records.map((r) => dayKey(new Date(r.completed_at))));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export function doneToday(records: LearningRecord[], now = new Date()): number {
  return records.filter((r) => dayKey(new Date(r.completed_at)) === dayKey(now)).length;
}

export function completedLessonIds(records: LearningRecord[]): Set<string> {
  return new Set(
    records.filter((r) => r.completion_status === 'completed').map((r) => r.lesson_id)
  );
}

/** False when the teacher paused this subject. An empty list means nothing is paused. */
export function isSubjectOpen(
  student: Pick<StudentProfile, 'assigned_modules'>,
  subject: ModuleCategory
): boolean {
  return student.assigned_modules.length === 0 || student.assigned_modules.includes(subject);
}

/** First unfinished lesson, starting from the subject practised most recently. */
export function nextLesson(
  lessons: Lesson[],
  records: LearningRecord[],
  subjects: ModuleCategory[]
): Lesson | null {
  const done = completedLessonIds(records);
  const last = [...records].sort((a, b) => b.completed_at.localeCompare(a.completed_at))[0];
  const order = [...subjects].sort(
    (a, b) => Number(b === last?.category) - Number(a === last?.category)
  );
  for (const subject of order) {
    const next = lessons
      .filter((l) => l.category === subject && l.is_enabled && !done.has(l.id))
      .sort((a, b) => a.order_index - b.order_index)[0];
    if (next) return next;
  }
  return null;
}

/** Honest score: 100 on the first try, less for each retry. Under 60 is marked for more practice. */
export function scoreFor(wrongAttempts: number): number {
  return Math.max(20, 100 - wrongAttempts * 15);
}

/** Same seed gives the same order, so cards do not jump around while a child is playing. */
export function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + i;
    const j = (h >>> 0) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
