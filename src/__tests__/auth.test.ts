import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from '../services/authService';
import { dataService } from '../services/dataService';
import {
  checkPassword,
  normalizePhone,
  validateEmail,
  validateEmailFormat,
} from '../services/validation';
import { RegistrationInput } from '../types/database';

const STRONG = 'Mango!Tree47';

/** DNS stub: only gmail.com and school.org can receive mail. */
function stubDns() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const domain = new URL(url).searchParams.get('name');
      const ok = domain === 'gmail.com' || domain === 'school.org';
      return {
        ok: true,
        json: async () => (ok ? { Status: 0, Answer: [{ type: 15, data: '5 mx.' }] } : { Status: 3 }),
      };
    })
  );
}

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  stubDns();
});

const student = (over: Partial<RegistrationInput> = {}): RegistrationInput => ({
  name: 'Kabir Singh',
  email: 'kid.one@gmail.com',
  phone: '',
  password: STRONG,
  role: 'student',
  consentAccepted: true,
  ageGroup: '11-13',
  guardian: {
    name: 'Neha Singh',
    email: 'neha.parent@gmail.com',
    phone: '98765 43210',
    relation: 'Mother',
  },
  ...over,
});

const teacher = (over: Partial<RegistrationInput> = {}) =>
  student({
    role: 'teacher',
    name: 'Asha Rao',
    email: 'asha@school.org',
    phone: '9876543211',
    guardian: undefined,
    ...over,
  });

describe('validation', () => {
  it('rejects weak, common and personal passwords', () => {
    for (const pw of ['', 'abc', 'alllowercase1!', 'NoSymbol123', 'Password@123', 'P@ssw0rd!9']) {
      expect(checkPassword(pw).ok, pw).toBe(false);
    }
    expect(checkPassword('Kabir!2468x', { name: 'Kabir Singh' }).ok).toBe(false);
    expect(checkPassword(STRONG, { name: 'Kabir Singh' }).ok).toBe(true);
  });

  it('rejects malformed, mistyped, disposable and undeliverable emails', async () => {
    for (const e of ['abc', 'a@b', 'a..b@gmail.com', 'a@gmail.con', 'a@mailinator.com']) {
      expect(validateEmailFormat(e), e).toBeTruthy();
    }
    expect(await validateEmail('someone@no-such-domain-xyz.com')).toMatch(/cannot receive/);
    expect(await validateEmail('someone@gmail.com')).toBeNull();
  });

  it('normalises Indian and international mobile numbers', () => {
    expect(normalizePhone('98765 43210')).toBe('+919876543210');
    expect(normalizePhone('+91-98765-43210')).toBe('+919876543210');
    expect(normalizePhone('+14155552671')).toBe('+14155552671');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('+911234567890')).toBeNull();
  });
});

describe('registration and login', () => {
  it('opens a student account only after both the student and the parent confirm', async () => {
    const reg = await authService.register(student());
    expect(reg.next).toBe('verify_email');

    const wrong = await authService.verifyEmail('kid.one@gmail.com', 'nope');
    expect(wrong.error).toBeTruthy();
    const step2 = await authService.verifyEmail('kid.one@gmail.com', reg.testCode!);
    expect(step2.next).toBe('verify_guardian');

    // Signing in again before the parent confirms does not let the student in
    const early = await authService.signIn('kid.one@gmail.com', STRONG, 'family');
    expect(early.next).toBe('verify_guardian');

    const sent = await authService.sendGuardianCode(step2.user!);
    const done = await authService.verifyGuardian(step2.user!, sent.testCode!);
    expect(done.next).toBe('enter');

    const own = await dataService.getStudents(done.user);
    expect(own).toHaveLength(1);
    expect(own[0].age_group).toBe('11-13');

    // The parent sets a first password, then sees only this child
    const reset = await authService.requestPasswordReset('neha.parent@gmail.com');
    expect(
      (await authService.resetPassword('neha.parent@gmail.com', reset.testCode!, 'River#Stone88'))
        .error
    ).toBeUndefined();
    const parent = await authService.signIn('neha.parent@gmail.com', 'River#Stone88', 'family');
    expect(parent.next).toBe('enter');
    expect((await dataService.getStudents(parent.user)).map((s) => s.name)).toEqual(['Kabir Singh']);
  });

  it('requires complete parent details with a different email', async () => {
    expect((await authService.register(student({ guardian: undefined }))).error).toBeTruthy();
    const same = student();
    same.guardian!.email = same.email;
    expect((await authService.register(same)).error).toMatch(/different/);
  });

  it('links the profile a teacher prepared for that student', async () => {
    const made = await dataService.createStudent({
      name: 'Kabir',
      avatar: 'fox',
      age_group: '8-10',
      learning_level: 'intermediate',
      support_notes: '',
      preferred_activities: [],
      assigned_modules: ['numbers'],
      adaptive_enabled: true,
      teacher_id: 'teacher-1',
      login_email: 'Kid.One@gmail.com',
    });
    const reg = await authService.register(student());
    const v = await authService.verifyEmail('kid.one@gmail.com', reg.testCode!);
    const sent = await authService.sendGuardianCode(v.user!);
    const done = await authService.verifyGuardian(v.user!, sent.testCode!);
    const own = await dataService.getStudents(done.user);
    expect(own.map((s) => s.id)).toEqual([made.student!.id]);
    expect(own[0].learning_level).toBe('intermediate');
  });

  it('keeps a teacher out until an admin approves them', async () => {
    const reg = await authService.register(teacher());
    const v = await authService.verifyEmail('asha@school.org', reg.testCode!);
    expect(v.next).toBe('await_approval');
    expect((await authService.signIn('asha@school.org', STRONG, 'staff')).next).toBe(
      'await_approval'
    );
    await authService.setTeacherApproved(v.user!.id, true);
    expect((await authService.signIn('asha@school.org', STRONG, 'staff')).next).toBe('enter');
    expect((await authService.signIn('asha@school.org', STRONG, 'family')).error).toMatch(/staff/);
  });

  it('refuses wrong passwords, typed demo logins and duplicate emails', async () => {
    const reg = await authService.register(teacher());
    await authService.verifyEmail('asha@school.org', reg.testCode!);
    expect((await authService.signIn('asha@school.org', 'wrong', 'staff')).error).toBeTruthy();
    expect((await authService.signIn('teacher@brightsteps.edu', 'x', 'staff')).error).toBeTruthy();
    expect((await authService.register(teacher())).error).toMatch(/already exists/);
  });

  it('locks a code after five wrong tries', async () => {
    const reg = await authService.register(teacher());
    const bad = reg.testCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await authService.verifyEmail('asha@school.org', bad);
    expect((await authService.verifyEmail('asha@school.org', reg.testCode!)).error).toMatch(
      /Too many/
    );
  });

  it('never stores the password itself', async () => {
    await authService.register(teacher());
    expect(localStorage.getItem('bs_users_v1')).not.toContain(STRONG);
  });
});
