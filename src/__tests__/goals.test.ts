import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dataService } from '../services/dataService';
import { dateOnly, goalProgress, sortGoals } from '../services/goals';
import { LearningGoal, LearningRecord } from '../types/database';

const now = new Date(2027, 0, 20, 12);
const goal = (over: Partial<LearningGoal> = {}): LearningGoal => ({
  id: 'g1',
  student_id: 's1',
  category: 'numbers',
  target: 2,
  title: '',
  due_date: '2027-01-31',
  achieved_at: null,
  created_at: '2027-01-10T08:00:00Z',
  ...over,
});
const record = (lesson_id: string, day: number, over: Partial<LearningRecord> = {}) =>
  ({
    id: `${lesson_id}-${day}`,
    student_id: 's1',
    lesson_id,
    category: 'numbers',
    completion_status: 'completed',
    completed_at: `2027-01-${day}T09:00:00Z`,
    ...over,
  }) as LearningRecord;

describe('goal progress', () => {
  it('counts different finished lessons since the goal was set', () => {
    const p = goalProgress(
      goal({ target: 5 }),
      [
        record('lesson-num-1', 12),
        record('lesson-num-1', 13), // the same lesson again
        record('lesson-num-2', 12, { completed_at: '2027-01-09T09:00:00Z' }), // before the goal
        record('lesson-num-3', 13, { completion_status: 'needs_practice' }),
        record('lesson-num-4', 13, { student_id: 's2' }),
        record('lesson-alpha-a', 13, { category: 'alphabets' }),
        record('game-trace-1', 13), // a drawing game, not a lesson
      ],
      now
    );
    expect(p).toMatchObject({ done: 1, reachedAt: null, overdue: false });
  });

  it('is reached when the last needed lesson was finished, in any record order', () => {
    const p = goalProgress(goal(), [record('lesson-num-3', 15), record('lesson-num-2', 14), record('lesson-num-1', 12)], now);
    expect(p).toMatchObject({ done: 2, reachedAt: '2027-01-14T09:00:00Z' });
  });

  it('is late only after its date, and never once reached', () => {
    expect(goalProgress(goal({ due_date: '2027-01-20' }), [], now).overdue).toBe(false);
    expect(goalProgress(goal({ due_date: '2027-01-19' }), [], now).overdue).toBe(true);
    const own = goal({ category: null, target: null, title: 'Ties shoes', due_date: '2027-01-19' });
    expect(goalProgress({ ...own, achieved_at: '2027-01-18T09:00:00Z' }, [], now).overdue).toBe(false);
  });

  it('puts open goals first, soonest on top', () => {
    const list = [
      goal({ id: 'late', due_date: '2027-03-01' }),
      goal({ id: 'done', category: null, target: null, title: 'x', achieved_at: '2027-01-12T09:00:00Z' }),
      goal({ id: 'soon', due_date: '2027-02-01' }),
    ].map((g) => goalProgress(g, [], now));
    expect(sortGoals(list).map((p) => p.goal.id)).toEqual(['soon', 'late', 'done']);
  });

  it('writes dates in local time', () => {
    expect(dateOnly(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05');
  });
});

describe('saving goals', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it('adds, changes and deletes, and keeps each child separate', async () => {
    await dataService.saveGoal(goal());
    await dataService.saveGoal(goal({ id: 'g2', student_id: 's2' }));
    await dataService.saveGoal(goal({ target: 4 }));
    expect((await dataService.getGoals(['s1'])).map((g) => [g.id, g.target])).toEqual([['g1', 4]]);
    await dataService.deleteGoal('g1');
    expect(await dataService.getGoals(['s1'])).toEqual([]);
    expect(await dataService.getGoals(['s2'])).toHaveLength(1);
    expect(await dataService.getGoals([])).toEqual([]);
  });
});
