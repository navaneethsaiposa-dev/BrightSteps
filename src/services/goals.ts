import { LearningGoal, LearningRecord } from '../types/database';

export interface GoalProgress {
  goal: LearningGoal;
  /** Different lessons finished since the goal was set, never more than the target. */
  done: number;
  /** When it was reached, or null while it is still open. */
  reachedAt: string | null;
  overdue: boolean;
}

/** A date as YYYY-MM-DD in local time, the way a date field writes it. */
export function dateOnly(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function goalProgress(goal: LearningGoal, records: LearningRecord[], now = new Date()): GoalProgress {
  let done = 0;
  let reachedAt = goal.achieved_at;
  if (goal.category && goal.target) {
    const since = new Date(goal.created_at).getTime();
    const firstTime = new Map<string, string>();
    const finished = records
      .filter(
        (r) =>
          r.student_id === goal.student_id &&
          r.category === goal.category &&
          r.completion_status === 'completed' &&
          !r.lesson_id.startsWith('game-') && // memory and drawing games are not lessons
          new Date(r.completed_at).getTime() >= since
      )
      .sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime());
    for (const r of finished) if (!firstTime.has(r.lesson_id)) firstTime.set(r.lesson_id, r.completed_at);
    done = Math.min(goal.target, firstTime.size);
    reachedAt = [...firstTime.values()][goal.target - 1] ?? null;
  }
  return { goal, done, reachedAt, overdue: !reachedAt && goal.due_date < dateOnly(now) };
}

/** Open goals first, soonest date on top; then reached ones, newest first. */
export function sortGoals(list: GoalProgress[]): GoalProgress[] {
  return [...list].sort((a, b) => {
    if (!a.reachedAt !== !b.reachedAt) return a.reachedAt ? 1 : -1;
    return a.reachedAt && b.reachedAt
      ? new Date(b.reachedAt).getTime() - new Date(a.reachedAt).getTime()
      : a.goal.due_date.localeCompare(b.goal.due_date);
  });
}
