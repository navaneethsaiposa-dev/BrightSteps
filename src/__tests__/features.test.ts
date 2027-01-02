import { describe, expect, it } from 'vitest';
import { pickPairs } from '../components/games/LessonGame';
import { PICTURES } from '../data/pictures';
import { buildCustomActivity, INITIAL_LESSONS, NUMBER_LESSONS } from '../data/seedLessons';
import { isSubjectOpen, nextLesson, scoreFor, shuffled, streakDays } from '../services/progress';
import { LearningRecord, Lesson } from '../types/database';

const record = (completed_at: string, over: Partial<LearningRecord> = {}): LearningRecord => ({
  id: completed_at,
  student_id: 's',
  lesson_id: 'x',
  category: 'numbers',
  activity_name: 'x',
  score: 100,
  attempts: 1,
  correct_count: 1,
  incorrect_count: 0,
  time_taken: 5,
  completion_status: 'completed',
  difficulty_at_attempt: 'beginner',
  completed_at,
  ...over,
});
const custom = (over: Partial<Lesson>): Lesson => ({
  ...INITIAL_LESSONS.find((l) => l.category === 'objects')!,
  id: 'lesson-custom-1',
  title: 'Mango',
  ...over,
});

describe('pictures', () => {
  it('has artwork for every built-in lesson and step', () => {
    const drawn = ['circle', 'square', 'rectangle', 'triangle', 'star', 'oval'];
    for (const l of INITIAL_LESSONS.filter((x) => x.category !== 'colours')) {
      for (const key of [l.lesson_content.visualKey, ...(l.lesson_content.steps || []).map((s) => s.visualKey)]) {
        expect(drawn.includes(key) || key in PICTURES, `${l.title}: ${key}`).toBe(true);
      }
    }
  });
});

describe('matching game', () => {
  it('always gives three clearly different pairs including the current lesson', () => {
    for (const l of INITIAL_LESSONS.filter((x) => x.category !== 'daily_life')) {
      const pairs = pickPairs(l, INITIAL_LESSONS.filter((x) => x.category === l.category));
      expect(pairs).toHaveLength(3);
      expect(pairs).toContain(l);
      expect(new Set(pairs.map((p) => p.lesson_content.primaryLabel)).size).toBe(3);
    }
  });
  it('uses different cards for different lessons', () => {
    const sets = NUMBER_LESSONS.slice(0, 6).map((l) => pickPairs(l, NUMBER_LESSONS).map((p) => p.id).sort().join());
    expect(new Set(sets).size).toBeGreaterThan(3);
  });
});

describe('games for lessons a teacher adds', () => {
  it('makes a solvable picture game', () => {
    const lesson = custom({
      lesson_content: { primaryLabel: 'Mango', visualType: 'object', visualKey: 'mango' },
    });
    const a = buildCustomActivity(lesson, [...INITIAL_LESSONS, lesson])!;
    expect(a.options.map((o) => o.id)).toContain(a.correct_answer);
    expect(new Set(a.options.map((o) => o.label)).size).toBe(a.options.length);
  });
  it('makes counting and ordering games', () => {
    const count = buildCustomActivity(
      custom({ category: 'numbers', lesson_content: { primaryLabel: '1', visualType: 'number', visualKey: 'duck', numericValue: 1 } }),
      INITIAL_LESSONS
    )!;
    expect(count.activity_type).toBe('counting');
    expect(count.options.every((o) => Number(o.label) > 0)).toBe(true);
    const step = (n: number) => ({ stepNumber: n, title: `S${n}`, instruction: '', visualKey: 'key', audioText: '' });
    const order = buildCustomActivity(
      custom({ category: 'daily_life', lesson_content: { primaryLabel: 'x', visualType: 'daily_life', visualKey: 'key', steps: [step(1), step(2)] } }),
      INITIAL_LESSONS
    )!;
    expect(order.correct_answer).toEqual(['step-1', 'step-2']);
  });
});

describe('progress', () => {
  const now = new Date(2026, 11, 29, 12);
  const day = (n: number) => record(new Date(2026, 11, 29 - n, 10).toISOString());
  it('counts days in a row and forgives today not being done yet', () => {
    expect(streakDays([day(0), day(1), day(1), day(2)], now)).toBe(3);
    expect(streakDays([day(1), day(2)], now)).toBe(2);
    expect(streakDays([day(2), day(3)], now)).toBe(0);
    expect(streakDays([], now)).toBe(0);
  });
  it('scores honestly so a struggle is marked for more practice', () => {
    expect([scoreFor(0), scoreFor(1), scoreFor(3), scoreFor(50)]).toEqual([100, 85, 55, 20]);
  });
  it('suggests the next unfinished lesson in the latest subject', () => {
    const next = nextLesson(INITIAL_LESSONS, [record('2026-12-29', { lesson_id: 'lesson-num-1' })], ['alphabets', 'numbers']);
    expect(next?.id).toBe('lesson-num-2');
  });
  it('shuffles the same way for the same seed without losing cards', () => {
    const items = [1, 2, 3, 4, 5, 6];
    expect(shuffled(items, 'a')).toEqual(shuffled(items, 'a'));
    expect([...shuffled(items, 'a')].sort()).toEqual(items);
  });
});

describe('paused subjects', () => {
  it('opens only the subjects the teacher left on', () => {
    expect(isSubjectOpen({ assigned_modules: ['alphabets'] }, 'alphabets')).toBe(true);
    expect(isSubjectOpen({ assigned_modules: ['alphabets'] }, 'numbers')).toBe(false);
  });

  it('treats an empty list as nothing paused', () => {
    expect(isSubjectOpen({ assigned_modules: [] }, 'numbers')).toBe(true);
  });
});
