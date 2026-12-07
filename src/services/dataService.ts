import { INITIAL_ACTIVITIES, INITIAL_LESSONS } from '../data/seedLessons';
import {
  DEMO_USERS,
  INITIAL_RECORDS,
  INITIAL_REWARDS,
  INITIAL_STUDENTS,
} from '../data/seedUsersAndRecords';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AccessibilitySettings,
  Activity,
  DifficultyLevel,
  LearningRecord,
  Lesson,
  ModuleCategory,
  Reward,
  StudentProfile,
  UserProfile,
  UserRole,
} from '../types/database';

const STORAGE_KEYS = {
  USERS: 'bs_users_v1',
  STUDENTS: 'bs_students_v1',
  LESSONS: 'bs_lessons_v1',
  ACTIVITIES: 'bs_activities_v1',
  RECORDS: 'bs_records_v1',
  REWARDS: 'bs_rewards_v1',
  SESSION_USER: 'bs_session_user_v1',
  ACTIVE_STUDENT_ID: 'bs_active_student_v1',
  ACCESSIBILITY: 'bs_accessibility_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

function ensureSeeded(): void {
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    writeStorage(STORAGE_KEYS.USERS, DEMO_USERS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.STUDENTS)) {
    writeStorage(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.LESSONS)) {
    writeStorage(STORAGE_KEYS.LESSONS, INITIAL_LESSONS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.ACTIVITIES)) {
    writeStorage(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
  }
  if (!localStorage.getItem(STORAGE_KEYS.RECORDS)) {
    writeStorage(STORAGE_KEYS.RECORDS, INITIAL_RECORDS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.REWARDS)) {
    writeStorage(STORAGE_KEYS.REWARDS, INITIAL_REWARDS);
  }
}

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontSize: 'normal',
  theme: 'calm',
  reducedMotion: false,
  audioEnabled: true,
  soundEffectsEnabled: true,
  speechRate: 'slow',
  backgroundMusicEnabled: false,
};

export const dataService = {
  isCloudMode(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  getAccessibilitySettings(): AccessibilitySettings {
    return readStorage<AccessibilitySettings>(
      STORAGE_KEYS.ACCESSIBILITY,
      DEFAULT_ACCESSIBILITY
    );
  },

  saveAccessibilitySettings(settings: AccessibilitySettings): void {
    writeStorage(STORAGE_KEYS.ACCESSIBILITY, settings);
  },

  getActiveStudentId(): string | null {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_STUDENT_ID);
  },

  setActiveStudentId(studentId: string | null): void {
    if (studentId) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_STUDENT_ID, studentId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_STUDENT_ID);
    }
  },

  // --- AUTHENTICATION & ROLE-BASED ACCESS ---
  getCurrentUser(): UserProfile | null {
    if (supabase) return null;
    ensureSeeded();
    return readStorage<UserProfile | null>(STORAGE_KEYS.SESSION_USER, null);
  },

  async getCurrentUserAsync(): Promise<UserProfile | null> {
    if (!supabase) return this.getCurrentUser();
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw new Error('Cloud session restore failed: ' + sessionError.message);
    const authUser = sessionData.session?.user;
    if (!authUser) {
      localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
      return null;
    }
    const { data: profile, error } = await supabase.from('users')
      .select('id,name,email,role,consent_accepted,consent_updated_at')
      .eq('id', authUser.id).single();
    if (error || !profile) throw new Error('Your account profile is missing or unavailable.');
    return profile as UserProfile;
  },

  async signIn(email: string, password: string): Promise<{ user: UserProfile | null; error?: string }> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        return { user: null, error: error?.message || 'Sign in failed.' };
      }
      const { data: profile, error: profileError } = await supabase
        .from('users')
        .select('id,name,email,role,consent_accepted,consent_updated_at')
        .eq('id', data.user.id)
        .single();
      if (profileError || !profile) {
        await supabase.auth.signOut();
        return { user: null, error: 'Your account profile could not be loaded. Contact the project administrator.' };
      }
      const userObj = profile as UserProfile;
      writeStorage(STORAGE_KEYS.SESSION_USER, userObj);
      return { user: userObj };
    }

    // Local persistent mode: match demo accounts or newly registered accounts
    const users = readStorage<Array<UserProfile & { password?: string }>>(STORAGE_KEYS.USERS, DEMO_USERS);
    const match = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!match) {
      return { user: null, error: 'Account not found. Try a Demo Sign-In button or register a new account.' };
    }
    if (match.password && match.password !== password) {
      return { user: null, error: 'Incorrect password.' };
    }
    const cleanUser: UserProfile = {
      id: match.id,
      name: match.name,
      email: match.email,
      role: match.role,
      consent_accepted: match.consent_accepted,
      consent_updated_at: match.consent_updated_at,
    };
    writeStorage(STORAGE_KEYS.SESSION_USER, cleanUser);
    return { user: cleanUser };
  },

  async signInAsDemoRole(role: UserRole): Promise<UserProfile> {
    ensureSeeded();
    const users = readStorage<UserProfile[]>(STORAGE_KEYS.USERS, DEMO_USERS);
    const demo = users.find((u) => u.role === role) || DEMO_USERS[0];
    writeStorage(STORAGE_KEYS.SESSION_USER, demo);
    return demo;
  },

  async registerUser(params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    consentAccepted: boolean;
  }): Promise<{ user: UserProfile | null; error?: string }> {
    ensureSeeded();
    if (!params.consentAccepted) {
      return { user: null, error: 'Please accept the learner privacy and consent policy.' };
    }

    if (supabase) {
      const normalizedEmail = params.email.trim().toLowerCase();
      if (!['parent', 'teacher', 'student'].includes(params.role)) {
        return { user: null, error: 'Administrator accounts are provisioned only for the verified owner email.' };
      }
      const consentUpdatedAt = new Date().toISOString();
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: params.password,
        options: { data: { name: params.name.trim(), role: params.role, consent_accepted: true, consent_updated_at: consentUpdatedAt } },
      });
      if (error || !data.user) return { user: null, error: error?.message || 'Registration failed.' };
      if (!data.session) return { user: null, error: 'Registration received. Please verify your email, then sign in.' };
      const { data: profile, error: profileError } = await supabase.from('users')
        .select('id,name,email,role,consent_accepted,consent_updated_at')
        .eq('id', data.user.id).single();
      if (profileError || !profile) {
        await supabase.auth.signOut();
        return { user: null, error: 'Your account profile is not ready. Please sign in again or contact the administrator.' };
      }
      return { user: profile as UserProfile };
    }

    const users = readStorage<Array<UserProfile & { password?: string }>>(STORAGE_KEYS.USERS, DEMO_USERS);
    if (users.some((u) => u.email.toLowerCase() === params.email.trim().toLowerCase())) {
      return { user: null, error: 'An account with this email already exists.' };
    }
    const newUser: UserProfile & { password?: string } = {
      id: `${params.role}-${Date.now()}`,
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      password: params.password,
      role: params.role,
      consent_accepted: true,
      consent_updated_at: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.USERS, [...users, newUser]);
    if (params.role === 'student') {
      const existingStudents = readStorage<StudentProfile[]>(
        STORAGE_KEYS.STUDENTS,
        INITIAL_STUDENTS
      );
      const alreadyLinked = existingStudents.some(
        (s) => s.login_email?.toLowerCase() === newUser.email
      );
      if (!alreadyLinked) {
        const autoProfile: StudentProfile = {
          id: `stu-${Date.now()}`,
          user_id: newUser.id,
          login_email: newUser.email,
          name: newUser.name,
          avatar: 'owl',
          age_group: '8-10',
          learning_level: 'beginner',
          support_notes: '',
          preferred_activities: ['alphabets', 'numbers'],
          assigned_modules: ['alphabets', 'numbers', 'shapes', 'colours', 'objects', 'daily_life'],
          adaptive_enabled: true,
          consecutive_correct: 0,
          consecutive_incorrect: 0,
          streak_days: 1,
          teacher_id: 'teacher-1',
          parent_id: null,
          caregiver_contact: '',
          is_demo: false,
          created_at: new Date().toISOString(),
        };
        writeStorage(STORAGE_KEYS.STUDENTS, [...existingStudents, autoProfile]);
      }
    }
    const cleanUser: UserProfile = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      consent_accepted: true,
      consent_updated_at: newUser.consent_updated_at,
    };
    writeStorage(STORAGE_KEYS.SESSION_USER, cleanUser);
    return { user: cleanUser };
  },

  async signOut(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
  },

  // --- STUDENTS (with Role-Based Access Control) ---
  async getStudents(viewer?: UserProfile | null): Promise<StudentProfile[]> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase.from('students').select('*').order('created_at', { ascending: true });
      if (error) throw new Error('Cloud student load failed: ' + error.message);
      return (data || []) as StudentProfile[];
    }
    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    if (!viewer) {
      // Student profile picker shows all classroom profiles on this device
      return all;
    }
    if (viewer.role === 'teacher') {
      return all.filter((s) => s.teacher_id === viewer.id || s.is_demo);
    }
    if (viewer.role === 'parent') {
      const viewerEmail = viewer.email.trim().toLowerCase();
      return all.filter(
        (s) =>
          s.parent_id === viewer.id ||
          (s.caregiver_contact || '').trim().toLowerCase() === viewerEmail
      );
    }
    // Dedicated student login sees strictly their own linked profile;
    // Demo classroom student ('student-user-1') can also switch across classroom profiles.
    if (viewer.id === 'student-user-1') {
      return all.filter((s) => s.user_id === viewer.id || s.is_demo || !s.user_id);
    }
    return all.filter((s) => s.user_id === viewer.id);
  },

  async createStudent(
    input: Omit<StudentProfile, 'id' | 'created_at' | 'consecutive_correct' | 'consecutive_incorrect' | 'streak_days'>,
    credentials?: { loginEmail?: string; loginPassword?: string }
  ): Promise<{ student?: StudentProfile; error?: string }> {
    ensureSeeded();
    const normalizedCaregiver = (input.caregiver_contact || '').trim().toLowerCase();
    const users = readStorage<Array<UserProfile & { password?: string }>>(
      STORAGE_KEYS.USERS,
      DEMO_USERS
    );

    // Link matching parent if registered
    const matchingParent = normalizedCaregiver
      ? users.find(
          (u) => u.role === 'parent' && u.email.trim().toLowerCase() === normalizedCaregiver
        )
      : undefined;

    let linkedUserId: string | null = input.user_id || null;
    const loginEmail = credentials?.loginEmail?.trim().toLowerCase() || '';
    const loginPassword = credentials?.loginPassword || '';

    if (loginEmail) {
      if (loginPassword.length < 4) {
        return { error: 'Student login password/PIN must be at least 4 characters.' };
      }
      if (users.some((u) => u.email.trim().toLowerCase() === loginEmail)) {
        return { error: `A user account with email "${loginEmail}" already exists.` };
      }
      const newStudentUser: UserProfile & { password?: string } = {
        id: `student-user-${Date.now()}`,
        name: input.name.trim(),
        email: loginEmail,
        password: loginPassword,
        role: 'student',
        consent_accepted: true,
        consent_updated_at: new Date().toISOString(),
      };
      writeStorage(STORAGE_KEYS.USERS, [...users, newStudentUser]);
      linkedUserId = newStudentUser.id;
    }

    const newStudent: StudentProfile = {
      ...input,
      user_id: linkedUserId,
      login_email: loginEmail || input.login_email,
      parent_id: input.parent_id || matchingParent?.id || null,
      caregiver_contact: normalizedCaregiver,
      id: `stu-${Date.now()}`,
      consecutive_correct: 0,
      consecutive_incorrect: 0,
      streak_days: 1,
      created_at: new Date().toISOString(),
    };

    if (supabase) {
      const { data, error } = await supabase.from('students').insert(newStudent).select().single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return { student: data as StudentProfile };
    }

    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    writeStorage(STORAGE_KEYS.STUDENTS, [...all, newStudent]);
    return { student: newStudent };
  },

  async restoreStudent(student: StudentProfile): Promise<StudentProfile> {
    ensureSeeded();
    if (supabase) {
      await supabase.from('students').upsert(student);
    }
    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    const exists = all.some((s) => s.id === student.id);
    const next = exists
      ? all.map((s) => (s.id === student.id ? student : s))
      : [...all, student];
    writeStorage(STORAGE_KEYS.STUDENTS, next);
    return student;
  },

  async updateStudent(
    updated: StudentProfile,
    credentials?: { loginEmail?: string; loginPassword?: string }
  ): Promise<StudentProfile> {
    ensureSeeded();
    const normalizedCaregiver = (updated.caregiver_contact || '').trim().toLowerCase();
    const users = readStorage<Array<UserProfile & { password?: string }>>(
      STORAGE_KEYS.USERS,
      DEMO_USERS
    );
    const matchingParent = normalizedCaregiver
      ? users.find(
          (u) => u.role === 'parent' && u.email.trim().toLowerCase() === normalizedCaregiver
        )
      : undefined;

    let linkedUserId = updated.user_id || null;
    let loginEmail = updated.login_email;
    const requestedEmail = credentials?.loginEmail?.trim().toLowerCase() || '';
    const requestedPassword = credentials?.loginPassword || '';

    if (requestedEmail && !linkedUserId && requestedPassword.length >= 4) {
      if (!users.some((u) => u.email.trim().toLowerCase() === requestedEmail)) {
        const newStudentUser: UserProfile & { password?: string } = {
          id: `student-user-${Date.now()}`,
          name: updated.name.trim(),
          email: requestedEmail,
          password: requestedPassword,
          role: 'student',
          consent_accepted: true,
          consent_updated_at: new Date().toISOString(),
        };
        writeStorage(STORAGE_KEYS.USERS, [...users, newStudentUser]);
        linkedUserId = newStudentUser.id;
        loginEmail = requestedEmail;
      }
    }

    const cleanUpdated: StudentProfile = {
      ...updated,
      user_id: linkedUserId,
      login_email: loginEmail,
      parent_id: updated.parent_id || matchingParent?.id || null,
      caregiver_contact: normalizedCaregiver,
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('students')
        .update(cleanUpdated)
        .eq('id', cleanUpdated.id)
        .select()
        .single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as StudentProfile;
    }
    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    const next = all.map((s) => (s.id === cleanUpdated.id ? cleanUpdated : s));
    writeStorage(STORAGE_KEYS.STUDENTS, next);
    return cleanUpdated;
  },

  async deleteStudent(studentId: string): Promise<void> {
    ensureSeeded();
    if (supabase) {
      const { error } = await supabase.from('students').delete().eq('id', studentId);
      if (error) throw new Error('Could not remove learner profile: ' + error.message);
      return;
    }
    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    writeStorage(
      STORAGE_KEYS.STUDENTS,
      all.filter((s) => s.id !== studentId)
    );
  },

  // --- LESSONS & ACTIVITIES ---
  async getLessons(): Promise<Lesson[]> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase.from('lessons').select('*').order('order_index', { ascending: true });
      if (error) throw new Error('Cloud lesson load failed: ' + error.message);
      const merged = new Map(INITIAL_LESSONS.map((lesson) => [lesson.id, lesson]));
      for (const lesson of (data || []) as Lesson[]) merged.set(lesson.id, lesson);
      return [...merged.values()].sort((a, b) => a.order_index - b.order_index);
    }
    return readStorage<Lesson[]>(STORAGE_KEYS.LESSONS, INITIAL_LESSONS);
  },

  async createLesson(
    input: Omit<Lesson, 'id' | 'order_index'>
  ): Promise<Lesson> {
    ensureSeeded();
    const lessons = readStorage<Lesson[]>(STORAGE_KEYS.LESSONS, INITIAL_LESSONS);
    const created: Lesson = {
      ...input,
      id: `lesson-custom-${Date.now()}`,
      order_index: lessons.length + 1,
    };
    if (supabase) {
      const { data, error } = await supabase.from('lessons').insert(created).select().single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as Lesson;
    }
    writeStorage(STORAGE_KEYS.LESSONS, [...lessons, created]);
    return created;
  },

  async updateLesson(updated: Lesson): Promise<Lesson> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase
        .from('lessons')
        .update(updated)
        .eq('id', updated.id)
        .select()
        .single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as Lesson;
    }
    const lessons = readStorage<Lesson[]>(STORAGE_KEYS.LESSONS, INITIAL_LESSONS);
    writeStorage(
      STORAGE_KEYS.LESSONS,
      lessons.map((l) => (l.id === updated.id ? updated : l))
    );
    return updated;
  },

  async getActivities(): Promise<Activity[]> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase.from('activities').select('*');
      if (error) throw new Error('Cloud activity load failed: ' + error.message);
      const merged = new Map(INITIAL_ACTIVITIES.map((activity) => [activity.id, activity]));
      for (const activity of (data || []) as Activity[]) merged.set(activity.id, activity);
      return [...merged.values()];
    }
    return readStorage<Activity[]>(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
  },

  async updateActivity(updated: Activity): Promise<Activity> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase
        .from('activities')
        .update(updated)
        .eq('id', updated.id)
        .select()
        .single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as Activity;
    }
    const all = readStorage<Activity[]>(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
    writeStorage(
      STORAGE_KEYS.ACTIVITIES,
      all.map((a) => (a.id === updated.id ? updated : a))
    );
    return updated;
  },

  // --- LEARNING RECORDS ---
  async getLearningRecords(studentIds?: string[]): Promise<LearningRecord[]> {
    ensureSeeded();
    if (supabase) {
      let query = supabase
        .from('learning_records')
        .select('*')
        .order('completed_at', { ascending: false });
      if (studentIds && studentIds.length > 0) {
        query = query.in('student_id', studentIds);
      }
      const { data, error } = await query;
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as LearningRecord[];
    }
    const all = readStorage<LearningRecord[]>(STORAGE_KEYS.RECORDS, INITIAL_RECORDS);
    const sorted = [...all].sort(
      (a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime()
    );
    if (studentIds) {
      return sorted.filter((r) => studentIds.includes(r.student_id));
    }
    return sorted;
  },

  async addLearningRecord(
    record: Omit<LearningRecord, 'id' | 'completed_at'>
  ): Promise<LearningRecord> {
    ensureSeeded();
    const created: LearningRecord = {
      ...record,
      id: `rec-${Date.now()}`,
      completed_at: new Date().toISOString(),
    };
    if (supabase) {
      // Let Postgres generate the UUID primary key. The local "rec-" IDs
      // are only for local-storage mode and are not valid UUIDs.
      const { id: _localId, ...cloudRecord } = created;
      const { data, error } = await supabase
        .from('learning_records')
        .insert(cloudRecord)
        .select()
        .single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as LearningRecord;
    }
    const all = readStorage<LearningRecord[]>(STORAGE_KEYS.RECORDS, INITIAL_RECORDS);
    writeStorage(STORAGE_KEYS.RECORDS, [created, ...all]);
    return created;
  },

  // --- REWARDS ---
  async getRewards(studentIds?: string[]): Promise<Reward[]> {
    ensureSeeded();
    if (supabase) {
      let query = supabase.from('rewards').select('*').order('earned_at', { ascending: false });
      if (studentIds && studentIds.length > 0) {
        query = query.in('student_id', studentIds);
      }
      const { data, error } = await query;
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as Reward[];
    }
    const all = readStorage<Reward[]>(STORAGE_KEYS.REWARDS, INITIAL_REWARDS);
    const sorted = [...all].sort(
      (a, b) => new Date(b.earned_at).getTime() - new Date(a.earned_at).getTime()
    );
    if (studentIds) {
      return sorted.filter((r) => studentIds.includes(r.student_id));
    }
    return sorted;
  },

  async addReward(reward: Omit<Reward, 'id' | 'earned_at'>): Promise<Reward> {
    ensureSeeded();
    const created: Reward = {
      ...reward,
      id: `rew-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      earned_at: new Date().toISOString(),
    };
    if (supabase) {
      // Let Postgres generate the UUID primary key. The local "rew-" IDs
      // are only for local-storage mode and are not valid UUIDs.
      const { id: _localId, ...cloudReward } = created;
      const { data, error } = await supabase.from('rewards').insert(cloudReward).select().single();
      if (error) throw new Error('Cloud operation failed: ' + error.message);
      if (data) return data as Reward;
    }
    const all = readStorage<Reward[]>(STORAGE_KEYS.REWARDS, INITIAL_REWARDS);
    writeStorage(STORAGE_KEYS.REWARDS, [created, ...all]);
    return created;
  },

  // --- HELPER: Assign difficulty or modules ---
  async setStudentDifficulty(studentId: string, level: DifficultyLevel, adaptiveEnabled: boolean) {
    const students = await this.getStudents();
    const target = students.find((s) => s.id === studentId);
    if (!target) return null;
    return this.updateStudent({
      ...target,
      learning_level: level,
      adaptive_enabled: adaptiveEnabled,
    });
  },

  async assignModulesToStudent(studentId: string, modules: ModuleCategory[]) {
    const students = await this.getStudents();
    const target = students.find((s) => s.id === studentId);
    if (!target) return null;
    return this.updateStudent({
      ...target,
      assigned_modules: modules,
    });
  },

  resetDemoData(): void {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    ensureSeeded();
  },
};
