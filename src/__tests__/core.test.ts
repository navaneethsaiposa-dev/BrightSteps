import { describe, expect, it } from 'vitest';
import {
  ALPHABET_LESSONS,
  COLOUR_LESSONS,
  DAILY_LIFE_LESSONS,
  INITIAL_ACTIVITIES,
  INITIAL_LESSONS,
  NUMBER_LESSONS,
  OBJECT_LESSONS,
  SHAPE_LESSONS,
} from '../data/seedLessons';
import { INITIAL_STUDENTS } from '../data/seedUsersAndRecords';
import { evaluateAdaptiveDifficulty } from '../services/adaptiveEngine';
import { StudentProfile } from '../types/database';

describe('BrightSteps Seed Content (25SCP06)', () => {
  it('contains required lesson counts for all 6 modules', () => {
    expect(ALPHABET_LESSONS).toHaveLength(26);
    expect(NUMBER_LESSONS).toHaveLength(20);
    expect(SHAPE_LESSONS).toHaveLength(6);
    expect(COLOUR_LESSONS).toHaveLength(8);
    expect(OBJECT_LESSONS.length).toBeGreaterThanOrEqual(20);
    expect(DAILY_LIFE_LESSONS.length).toBeGreaterThanOrEqual(10);
  });

  it('ensures every generated activity has valid options and matching correct_answer', () => {
    expect(INITIAL_ACTIVITIES.length).toBeGreaterThanOrEqual(INITIAL_LESSONS.length);
    for (const act of INITIAL_ACTIVITIES) {
      expect(act.options.length).toBeGreaterThanOrEqual(3);
      if (Array.isArray(act.correct_answer)) {
        const optionIds = act.options.map((o) => o.id);
        for (const ans of act.correct_answer) {
          expect(optionIds).toContain(ans);
        }
      } else {
        const optionIds = act.options.map((o) => o.id);
        expect(optionIds).toContain(act.correct_answer);
      }
    }
  });
});

describe('Adaptive Difficulty Engine', () => {
  it('promotes student from beginner to intermediate after 3 consecutive first-try wins', () => {
    let student: StudentProfile = {
      ...INITIAL_STUDENTS[0],
      learning_level: 'beginner',
      consecutive_correct: 0,
    };

    for (let i = 0; i < 2; i++) {
      const res = evaluateAdaptiveDifficulty(student, {
        wasCorrectFirstTry: true,
        attemptsUsed: 1,
        timeTakenSeconds: 15,
      });
      student = res.updatedStudent;
      expect(res.feedback.reason).toBe('unchanged');
    }

    const third = evaluateAdaptiveDifficulty(student, {
      wasCorrectFirstTry: true,
      attemptsUsed: 1,
      timeTakenSeconds: 12,
    });
    expect(third.updatedStudent.learning_level).toBe('intermediate');
    expect(third.feedback.reason).toBe('level_up');
  });

  it('simplifies from intermediate to beginner after 2 consecutive high-attempt struggles', () => {
    let student: StudentProfile = {
      ...INITIAL_STUDENTS[1],
      learning_level: 'intermediate',
      consecutive_incorrect: 0,
    };

    const first = evaluateAdaptiveDifficulty(student, {
      wasCorrectFirstTry: false,
      attemptsUsed: 3,
      timeTakenSeconds: 30,
    });
    student = first.updatedStudent;
    expect(first.feedback.reason).toBe('unchanged');

    const second = evaluateAdaptiveDifficulty(student, {
      wasCorrectFirstTry: false,
      attemptsUsed: 4,
      timeTakenSeconds: 35,
    });
    expect(second.updatedStudent.learning_level).toBe('beginner');
    expect(second.feedback.reason).toBe('simplify');
    expect(second.feedback.recommendRepeatLesson).toBe(true);
  });

  it('never downgrades difficulty solely because a student took longer', () => {
    const student: StudentProfile = {
      ...INITIAL_STUDENTS[1],
      learning_level: 'intermediate',
      consecutive_correct: 0,
      consecutive_incorrect: 0,
    };
    const res = evaluateAdaptiveDifficulty(student, {
      wasCorrectFirstTry: false,
      attemptsUsed: 2,
      timeTakenSeconds: 120,
    });
    expect(res.updatedStudent.learning_level).toBe('intermediate');
    expect(res.feedback.reason).toBe('extra_support');
  });
});
