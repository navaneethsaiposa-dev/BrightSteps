import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DEMO_USERS, INITIAL_STUDENTS } from '../data/seedUsersAndRecords';
import { supabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';
import {
  AuthDoor,
  GuardianDetails,
  RegistrationInput,
  StudentProfile,
  UserProfile,
  UserRole,
} from '../types/database';
import {
  ensureSeeded,
  readCloudCache,
  readStorage,
  STORAGE_KEYS,
  writeCloudCache,
  writeStorage,
} from './dataService';
import { checkPassword, normalizeEmail, normalizePhone, validateEmail } from './validation';

/**
 * Accounts and verification.
 *
 * Cloud mode (the default): Supabase emails real one-time codes, and database
 * functions in supabase/schema.sql enforce every rule.
 *
 * Demo mode: a browser cannot send email. While developing (`npm run demo`) the code is
 * returned as `testCode` so the flow can be tried. In a production build without Supabase,
 * registration is switched off so that no unverified email can be accepted.
 */

/** What the person still has to do before they can enter. */
export type NextStep = 'enter' | 'verify_email' | 'verify_guardian' | 'await_approval';

export interface AuthResult {
  error?: string;
  next?: NextStep;
  user?: UserProfile;
  /** Local development only: the code that a real email would have contained. */
  testCode?: string;
}

interface LocalUser extends UserProfile {
  password_hash?: string;
  password_salt?: string;
  /** Plain text left by an older version; replaced by a hash at the next sign-in. */
  password?: string;
  email_verified?: boolean;
}

const DOOR_ROLES: Record<AuthDoor, UserRole[]> = {
  family: ['student', 'parent'],
  staff: ['teacher', 'admin'],
};

const CODE_LIFETIME_MS = 10 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

function nextStepFor(user: UserProfile): NextStep {
  if (user.role === 'student' && !user.guardian_verified_at) return 'verify_guardian';
  if (user.role === 'teacher' && user.approved === false) return 'await_approval';
  return 'enter';
}

function doorError(user: UserProfile, door: AuthDoor): string | null {
  if (DOOR_ROLES[door].includes(user.role)) return null;
  return door === 'staff'
    ? 'This is a student or parent account. Please use the Student & Parent login.'
    : 'This is a staff account. Please use the Admin & Teacher login.';
}

// ---------------------------------------------------------------- local mode

const localCodes = new Map<string, { code: string; expires: number; attempts: number }>();

function issueLocalCode(key: string): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  const code = String(n).padStart(6, '0');
  localCodes.set(key, { code, expires: Date.now() + CODE_LIFETIME_MS, attempts: 0 });
  return code;
}

function useLocalCode(key: string, code: string): string | null {
  const entry = localCodes.get(key);
  if (!entry || entry.expires < Date.now()) {
    return 'This code has expired. Please ask for a new one.';
  }
  if (entry.attempts >= MAX_CODE_ATTEMPTS) {
    return 'Too many wrong tries. Please ask for a new code.';
  }
  if (entry.code !== code.trim()) {
    entry.attempts += 1;
    return 'That code is not correct. Please check and try again.';
  }
  localCodes.delete(key);
  return null;
}

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100_000 },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

async function passwordFields(password: string) {
  const password_salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return {
    password_salt,
    password_hash: await hashPassword(password, password_salt),
    password: undefined,
  };
}

const localUsers = () => readStorage<LocalUser[]>(STORAGE_KEYS.USERS, DEMO_USERS);
const findLocal = (email: string) =>
  localUsers().find((u) => u.email.toLowerCase() === normalizeEmail(email));

function saveLocal(user: LocalUser): LocalUser {
  const users = localUsers();
  writeStorage(
    STORAGE_KEYS.USERS,
    users.some((u) => u.id === user.id)
      ? users.map((u) => (u.id === user.id ? user : u))
      : [...users, user]
  );
  return user;
}

function publicProfile(user: LocalUser): UserProfile {
  const copy = { ...user };
  delete copy.password;
  delete copy.password_hash;
  delete copy.password_salt;
  delete copy.email_verified;
  return copy;
}

/** Links a profile the teacher already prepared for this email, or creates a new one. */
function openLocalStudentProfile(user: UserProfile, parentId: string): void {
  const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
  if (all.some((s) => s.user_id === user.id)) return;
  const link = {
    user_id: user.id,
    parent_id: parentId,
    login_email: user.email,
    caregiver_contact: user.guardian_email || '',
  };
  const prepared = all.find((s) => !s.user_id && s.login_email === user.email);
  if (prepared) {
    writeStorage(
      STORAGE_KEYS.STUDENTS,
      all.map((s) => (s.id === prepared.id ? { ...s, ...link } : s))
    );
    return;
  }
  writeStorage(STORAGE_KEYS.STUDENTS, [
    ...all,
    {
      ...link,
      id: `stu-${crypto.randomUUID()}`,
      name: user.name,
      avatar: 'owl',
      age_group: user.age_group || '8-10',
      learning_level: 'beginner',
      support_notes: '',
      preferred_activities: ['alphabets', 'numbers'],
      assigned_modules: ['alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life'],
      adaptive_enabled: true,
      consecutive_correct: 0,
      consecutive_incorrect: 0,
      streak_days: 1,
      teacher_id: null,
      is_demo: false,
      created_at: new Date().toISOString(),
    } satisfies StudentProfile,
  ]);
}

// ---------------------------------------------------------------- cloud mode

function friendly(error: { message: string; code?: string }): string {
  const text = `${error.code || ''} ${error.message}`.toLowerCase();
  if (text.includes('not authorized') || text.includes('error sending')) {
    return 'The verification email could not be sent. The school admin needs to finish the email (SMTP) setup in Supabase.';
  }
  if (text.includes('rate') || text.includes('security purposes')) {
    return 'Too many requests. Please wait a minute and try again.';
  }
  if (text.includes('expired') || text.includes('invalid otp') || text.includes('otp')) {
    return 'That code is wrong or has expired. Please check it or ask for a new one.';
  }
  if (text.includes('invalid login')) return 'Email or password is not correct.';
  if (text.includes('already registered')) return 'An account with this email already exists.';
  if (text.includes('fetch')) return 'Could not connect. Please check your internet.';
  return error.message;
}

async function cloudProfile(client: SupabaseClient): Promise<UserProfile | null> {
  const { data: auth } = await client.auth.getSession();
  const id = auth.session?.user.id;
  if (!id) return null;
  const { data } = await client.from('users').select('*').eq('id', id).maybeSingle();
  return (data as UserProfile) || null;
}

/** Separate short-lived client, so the parent's sign-in never replaces the student's. */
let guardianClient: SupabaseClient | null = null;
function getGuardianClient(): SupabaseClient {
  guardianClient ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: 'bs-guardian' },
  });
  return guardianClient;
}

async function cloudResult(): Promise<AuthResult> {
  const user = await cloudProfile(supabase!);
  if (!user) {
    await supabase!.auth.signOut();
    return { error: 'This account has no BrightSteps profile. Please contact the school admin.' };
  }
  const next = nextStepFor(user);
  if (next === 'await_approval') await supabase!.auth.signOut();
  return { user, next };
}

// ---------------------------------------------------------------- validation

async function cleanGuardian(
  guardian: GuardianDetails | undefined,
  studentEmail: string
): Promise<{ error: string } | { guardian: GuardianDetails }> {
  if (!guardian || guardian.name.trim().length < 2) {
    return { error: 'Please enter the parent or guardian’s full name.' };
  }
  const emailError = await validateEmail(guardian.email);
  if (emailError) return { error: `Parent email: ${emailError}` };
  const email = normalizeEmail(guardian.email);
  if (email === studentEmail) {
    return { error: 'The parent’s email must be different from the student’s email.' };
  }
  const phone = normalizePhone(guardian.phone);
  if (!phone) return { error: 'Please enter a valid parent mobile number.' };
  return {
    guardian: { name: guardian.name.trim(), email, phone, relation: guardian.relation },
  };
}

type CleanRegistration = Omit<RegistrationInput, 'phone'> & { phone: string | null };

async function cleanRegistration(
  input: RegistrationInput
): Promise<{ error: string } | { data: CleanRegistration }> {
  if (input.name.trim().length < 2) return { error: 'Please enter the full name.' };
  if (!input.consentAccepted) {
    return { error: 'Please accept the learner privacy and consent policy.' };
  }
  const emailError = await validateEmail(input.email);
  if (emailError) return { error: emailError };
  const email = normalizeEmail(input.email);

  const phone = input.phone.trim() ? normalizePhone(input.phone) : null;
  // A child may not have a phone, so only students can leave it empty
  if (!phone && (input.phone.trim() || input.role !== 'student')) {
    return { error: 'Please enter a valid mobile number.' };
  }
  const failed = checkPassword(input.password, { name: input.name, email }).rules.find(
    (r) => !r.passed
  );
  if (failed) return { error: `Password is not strong enough. Needed: ${failed.label}.` };

  let guardian: GuardianDetails | undefined;
  if (input.role === 'student') {
    const res = await cleanGuardian(input.guardian, email);
    if ('error' in res) return res;
    guardian = res.guardian;
  }
  return { data: { ...input, name: input.name.trim(), email, phone, guardian } };
}

// ---------------------------------------------------------------- public API

export const authService = {
  /** False in a production build without Supabase, where no email could be verified. */
  canRegister(): boolean {
    return supabase !== null || import.meta.env.DEV;
  },

  /** True when codes are shown on screen instead of being emailed. */
  isTestMode(): boolean {
    return supabase === null;
  },

  /** The signed-in user, if their account is fully verified. */
  async restoreSession(): Promise<UserProfile | null> {
    ensureSeeded();
    if (!supabase) return readStorage<UserProfile | null>(STORAGE_KEYS.SESSION_USER, null);
    const user = await cloudProfile(supabase);
    if (user && nextStepFor(user) === 'enter') {
      writeCloudCache('user', user);
      return user;
    }
    // Without internet, carry on as the person who was already signed in on this device
    return navigator.onLine ? null : readCloudCache<UserProfile>('user');
  },

  async register(input: RegistrationInput): Promise<AuthResult> {
    ensureSeeded();
    if (!this.canRegister()) {
      return { error: 'Registration is not available until email verification is set up.' };
    }
    const clean = await cleanRegistration(input);
    if ('error' in clean) return clean;
    const { name, email, phone, password, role, ageGroup, guardian } = clean.data;

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            phone,
            role,
            age_group: ageGroup,
            guardian_name: guardian?.name,
            guardian_email: guardian?.email,
            guardian_phone: guardian?.phone,
            guardian_relation: guardian?.relation,
          },
        },
      });
      if (error) return { error: friendly(error) };
      if (data.session) {
        // "Confirm email" is off in Supabase, so nothing was verified
        await supabase.auth.signOut();
        return {
          error: 'Email verification is switched off in Supabase. Turn on "Confirm email" first.',
        };
      }
      // Supabase returns a user with no identities when the email is already taken
      if (data.user && data.user.identities?.length === 0) {
        return { error: 'An account with this email already exists. Please sign in.' };
      }
      return { next: 'verify_email' };
    }

    const existing = findLocal(email);
    // An unverified attempt can be replaced: nobody has proved they own that email yet
    if (existing && existing.email_verified !== false) {
      return { error: 'An account with this email already exists. Please sign in.' };
    }
    saveLocal({
      id: existing?.id || `${role}-${crypto.randomUUID()}`,
      name,
      email,
      phone,
      role,
      approved: role !== 'teacher',
      consent_accepted: true,
      consent_updated_at: new Date().toISOString(),
      age_group: ageGroup || null,
      guardian_name: guardian?.name || null,
      guardian_email: guardian?.email || null,
      guardian_phone: guardian?.phone || null,
      guardian_relation: guardian?.relation || null,
      guardian_verified_at: null,
      email_verified: false,
      ...(await passwordFields(password)),
    });
    return { next: 'verify_email', testCode: issueLocalCode(`email:${email}`) };
  },

  async resendEmailCode(rawEmail: string): Promise<AuthResult> {
    const email = normalizeEmail(rawEmail);
    if (supabase) {
      const { error } = await supabase.auth.resend({ type: 'signup', email });
      return error ? { error: friendly(error) } : {};
    }
    return { testCode: issueLocalCode(`email:${email}`) };
  },

  /** `registration` is passed when the person has just filled in the form. */
  async verifyEmail(
    rawEmail: string,
    code: string,
    registration?: RegistrationInput
  ): Promise<AuthResult> {
    const email = normalizeEmail(rawEmail);
    if (supabase) {
      const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
      if (error) return { error: friendly(error) };
      if (registration) {
        // If somebody else started a sign-up with this email earlier, Supabase kept their
        // details and password. The real owner has now proved the email, so theirs win.
        const { error: pwError } = await supabase.auth.updateUser({
          password: registration.password,
        });
        if (pwError && pwError.code !== 'same_password') {
          await supabase.auth.signOut();
          return { error: friendly(pwError) };
        }
        const { error: detailsError } = await supabase.rpc('complete_registration', {
          p_name: registration.name.trim(),
          p_phone: normalizePhone(registration.phone),
          p_role: registration.role,
          p_age_group: registration.ageGroup || null,
          p_guardian_name: registration.guardian?.name.trim() || null,
          p_guardian_email: registration.guardian
            ? normalizeEmail(registration.guardian.email)
            : null,
          p_guardian_phone: registration.guardian
            ? normalizePhone(registration.guardian.phone)
            : null,
          p_guardian_relation: registration.guardian?.relation || null,
        });
        if (detailsError) {
          await supabase.auth.signOut();
          return { error: friendly(detailsError) };
        }
      }
      return cloudResult();
    }

    const user = findLocal(email);
    if (!user) return { error: 'Account not found. Please register again.' };
    const codeError = useLocalCode(`email:${email}`, code);
    if (codeError) return { error: codeError };
    saveLocal({ ...user, email_verified: true });
    return { user: publicProfile(user), next: nextStepFor(user) };
  },

  async sendGuardianCode(student: UserProfile): Promise<AuthResult> {
    const email = student.guardian_email;
    if (!email) return { error: 'No parent email is saved. Please enter the parent details.' };
    if (supabase) {
      const { error } = await getGuardianClient().auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          data: { role: 'parent', name: student.guardian_name, phone: student.guardian_phone },
        },
      });
      return error ? { error: friendly(error) } : {};
    }
    return { testCode: issueLocalCode(`guardian:${student.id}`) };
  },

  /** Lets a student fix a mistyped parent email before the parent has confirmed. */
  async changeGuardian(student: UserProfile, details: GuardianDetails): Promise<AuthResult> {
    const clean = await cleanGuardian(details, student.email);
    if ('error' in clean) return clean;
    const g = clean.guardian;
    if (supabase) {
      const { error } = await supabase.rpc('update_guardian', {
        p_name: g.name,
        p_email: g.email,
        p_phone: g.phone,
        p_relation: g.relation,
      });
      if (error) return { error: friendly(error) };
    }
    const user: UserProfile = {
      ...student,
      guardian_name: g.name,
      guardian_email: g.email,
      guardian_phone: g.phone,
      guardian_relation: g.relation,
    };
    if (!supabase) {
      const stored = findLocal(student.email);
      if (stored) saveLocal({ ...stored, ...user });
    }
    const sent = await this.sendGuardianCode(user);
    return { ...sent, user };
  },

  async verifyGuardian(student: UserProfile, code: string): Promise<AuthResult> {
    if (supabase) {
      const client = getGuardianClient();
      const { error } = await client.auth.verifyOtp({
        email: student.guardian_email || '',
        token: code.trim(),
        type: 'email',
      });
      if (error) return { error: friendly(error) };
      // Runs as the parent: the database checks that this email is the one the student named
      const { error: confirmError } = await client.rpc('confirm_guardian', {
        p_student: student.id,
      });
      await client.auth.signOut({ scope: 'local' });
      if (confirmError) return { error: friendly(confirmError) };
      return cloudResult();
    }

    const stored = findLocal(student.email);
    const guardianEmail = stored?.guardian_email;
    if (!stored || !guardianEmail) return { error: 'Account not found. Please register again.' };
    let parent = findLocal(guardianEmail);
    if (parent?.role === 'student') {
      return { error: 'That email belongs to a student account. Please use the parent’s email.' };
    }
    const codeError = useLocalCode(`guardian:${student.id}`, code);
    if (codeError) return { error: codeError };
    const now = new Date().toISOString();
    if (!parent) {
      // Same as the cloud: the parent gets an account and sets a password when they want to
      parent = saveLocal({
        id: `parent-${crypto.randomUUID()}`,
        name: stored.guardian_name || 'Parent',
        email: guardianEmail,
        phone: stored.guardian_phone,
        role: 'parent',
        approved: true,
        consent_accepted: true,
        consent_updated_at: now,
        email_verified: true,
      });
    }
    const verified = saveLocal({ ...stored, guardian_verified_at: now });
    openLocalStudentProfile(verified, parent.id);
    return { user: publicProfile(verified), next: 'enter' };
  },

  async signIn(rawEmail: string, password: string, door: AuthDoor): Promise<AuthResult> {
    ensureSeeded();
    const email = normalizeEmail(rawEmail);
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error?.code === 'email_not_confirmed') {
        const resent = await this.resendEmailCode(email);
        return { ...resent, next: resent.error ? undefined : 'verify_email' };
      }
      if (error) return { error: friendly(error) };
      const result = await cloudResult();
      const wrongDoor = result.user && doorError(result.user, door);
      if (wrongDoor) {
        await supabase.auth.signOut();
        return { error: wrongDoor };
      }
      return result;
    }

    const user = findLocal(email);
    if (user && DEMO_USERS.some((d) => d.id === user.id)) {
      return { error: 'This is a sample account. Please use the demo buttons to open it.' };
    }
    const matches =
      user &&
      (user.password_hash && user.password_salt
        ? (await hashPassword(password, user.password_salt)) === user.password_hash
        : Boolean(user.password) && user.password === password);
    if (!user || !matches) return { error: 'Email or password is not correct.' };

    const wrongDoor = doorError(user, door);
    if (wrongDoor) return { error: wrongDoor };
    if (user.password) saveLocal({ ...user, ...(await passwordFields(password)) });
    if (!user.email_verified) {
      if (!this.canRegister()) {
        return { error: 'This email was never verified, and verification is not set up yet.' };
      }
      return { next: 'verify_email', testCode: issueLocalCode(`email:${email}`) };
    }
    return { user: publicProfile(user), next: nextStepFor(user) };
  },

  /** Opens the app for a fully verified user. */
  startSession(user: UserProfile): void {
    if (!supabase) writeStorage(STORAGE_KEYS.SESSION_USER, user);
  },

  signInAsDemoRole(role: UserRole): UserProfile {
    ensureSeeded();
    const demo = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];
    writeStorage(STORAGE_KEYS.SESSION_USER, demo);
    return demo;
  },

  async signOut(): Promise<void> {
    if (supabase) await supabase.auth.signOut();
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
    localStorage.removeItem(STORAGE_KEYS.CLOUD_CACHE);
  },

  async requestPasswordReset(rawEmail: string): Promise<AuthResult> {
    const email = normalizeEmail(rawEmail);
    const emailError = await validateEmail(email);
    if (emailError) return { error: emailError };
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      return error ? { error: friendly(error) } : {};
    }
    if (!this.canRegister()) return { error: 'Password reset is not available yet.' };
    const user = findLocal(email);
    // Same reply either way, so nobody can find out which emails have accounts
    if (!user || DEMO_USERS.some((d) => d.id === user.id)) return {};
    return { testCode: issueLocalCode(`reset:${email}`) };
  },

  async resetPassword(rawEmail: string, code: string, password: string): Promise<AuthResult> {
    const email = normalizeEmail(rawEmail);
    const failed = checkPassword(password, { email }).rules.find((r) => !r.passed);
    if (failed) return { error: `Password is not strong enough. Needed: ${failed.label}.` };
    if (supabase) {
      const { data: current } = await supabase.auth.getSession();
      // A used code cannot be sent twice, so skip it if only the password needs another try
      if (current.session?.user.email !== email) {
        const { error } = await supabase.auth.verifyOtp({
          email,
          token: code.trim(),
          type: 'recovery',
        });
        if (error) return { error: friendly(error) };
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error && error.code !== 'same_password') return { error: friendly(error) };
      await supabase.auth.signOut();
      return {};
    }
    const codeError = useLocalCode(`reset:${email}`, code);
    if (codeError) return { error: codeError };
    const user = findLocal(email);
    if (!user) return { error: 'Account not found.' };
    saveLocal({ ...user, email_verified: true, ...(await passwordFields(password)) });
    return {};
  },

  // --- Admin ---
  async listUsers(): Promise<UserProfile[]> {
    if (supabase) {
      const { data } = await supabase.from('users').select('*').order('created_at');
      return (data || []) as UserProfile[];
    }
    return localUsers().map(publicProfile);
  },

  async setTeacherApproved(userId: string, approved: boolean): Promise<string | null> {
    if (supabase) {
      const { error } = await supabase.rpc('admin_set_approved', {
        p_user: userId,
        p_approved: approved,
      });
      return error ? friendly(error) : null;
    }
    const user = localUsers().find((u) => u.id === userId);
    if (user) saveLocal({ ...user, approved });
    return null;
  },
};
