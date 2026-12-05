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
import { dataService } from '../services/dataService';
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

describe('Student Account Creation & Access Control', () => {
  it('creates a student account with login credentials and scopes access properly', async () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
      configurable: true,
    });

    const created = await dataService.createStudent(
      {
        name: 'Kabir',
        avatar: 'fox',
        age_group: '8-10',
        learning_level: 'beginner',
        support_notes: 'Needs visual cues',
        preferred_activities: ['alphabets'],
        assigned_modules: ['alphabets', 'numbers'],
        adaptive_enabled: true,
        teacher_id: 'teacher-1',
        parent_id: null,
        caregiver_contact: 'PARENT@BRIGHTSTEPS.EDU ',
        user_id: null,
        is_demo: false,
      },
      { loginEmail: 'kabir@brightsteps.edu', loginPassword: 'password123' }
    );

    expect(created.error).toBeUndefined();
    expect(created.student?.user_id).toBeTruthy();
    expect(created.student?.caregiver_contact).toBe('parent@brightsteps.edu');

    // New student can sign in with their own email and sees only their profile
    const loginRes = await dataService.signIn('kabir@brightsteps.edu', 'password123');
    expect(loginRes.user?.role).toBe('student');
    const scopedForKabir = await dataService.getStudents(loginRes.user);
    expect(scopedForKabir).toHaveLength(1);
    expect(scopedForKabir[0].name).toBe('Kabir');

    // Demo student view can still see classroom profiles
    const demoStudent = await dataService.signInAsDemoRole('student');
    const classroomStudents = await dataService.getStudents(demoStudent);
    expect(classroomStudents.some((s) => s.name === 'Aarav (Demo)')).toBe(true);

    // Linked parent sees Kabir too
    const parentUser = await dataService.signInAsDemoRole('parent');
    const parentStudents = await dataService.getStudents(parentUser);
    expect(parentStudents.some((s) => s.name === 'Kabir')).toBe(true);
  });
});
