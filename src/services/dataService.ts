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
} from '../types/database';

export const STORAGE_KEYS = {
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

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function ensureSeeded(): void {
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    writeStorage(STORAGE_KEYS.USERS, DEMO_USERS);
  } else {
    // Browsers seeded by an older version may be missing newer demo accounts
    const users = readStorage<UserProfile[]>(STORAGE_KEYS.USERS, DEMO_USERS);
    const missing = DEMO_USERS.filter((d) => !users.some((u) => u.id === d.id));
    if (missing.length > 0) writeStorage(STORAGE_KEYS.USERS, [...missing, ...users]);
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

  // --- STUDENTS (with Role-Based Access Control) ---
  async getStudents(viewer?: UserProfile | null): Promise<StudentProfile[]> {
    ensureSeeded();
    if (supabase) {
      // Row Level Security decides which rows this account may see
      const { data } = await supabase
        .from('students')
        .select('*')
        .order('created_at', { ascending: true });
      return (data || []) as StudentProfile[];
    }
    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    if (!viewer) {
      // The picker shows shared classroom profiles; students with their own login must sign in
      return all.filter((s) => s.is_demo || !s.user_id);
    }
    if (viewer.role === 'admin') {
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

  /** Finds the registered parent whose email matches (local mode only; the database does this in the cloud). */
  findParentId(caregiverEmail: string): string | null {
    if (!caregiverEmail) return null;
    const users = readStorage<UserProfile[]>(STORAGE_KEYS.USERS, DEMO_USERS);
    return (
      users.find((u) => u.role === 'parent' && u.email.trim().toLowerCase() === caregiverEmail)
        ?.id || null
    );
  },

  /**
   * Teachers add a learner profile. If they enter the student's email, the profile is
   * linked when that student registers and their parent confirms by email.
   */
  async createStudent(
    input: Omit<
      StudentProfile,
      'id' | 'created_at' | 'consecutive_correct' | 'consecutive_incorrect' | 'streak_days'
    >
  ): Promise<{ student?: StudentProfile; error?: string }> {
    ensureSeeded();
    const caregiver = (input.caregiver_contact || '').trim().toLowerCase();
    const newStudent: StudentProfile = {
      ...input,
      login_email: (input.login_email || '').trim().toLowerCase(),
      caregiver_contact: caregiver,
      id: `stu-${crypto.randomUUID()}`,
      consecutive_correct: 0,
      consecutive_incorrect: 0,
      streak_days: 1,
      created_at: new Date().toISOString(),
    };

    if (supabase) {
      const { data, error } = await supabase.from('students').insert(newStudent).select().single();
      if (error || !data) return { error: error?.message || 'Could not save the student.' };
      return { student: data as StudentProfile };
    }

    newStudent.parent_id = input.parent_id || this.findParentId(caregiver);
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

  async updateStudent(updated: StudentProfile): Promise<StudentProfile> {
    ensureSeeded();
    const caregiver = (updated.caregiver_contact || '').trim().toLowerCase();
    const cleanUpdated: StudentProfile = {
      ...updated,
      login_email: (updated.login_email || '').trim().toLowerCase(),
      caregiver_contact: caregiver,
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('students')
        .update(cleanUpdated)
        .eq('id', cleanUpdated.id)
        .select()
        .single();
      if (!error && data) return data as StudentProfile;
      return cleanUpdated;
    }
    cleanUpdated.parent_id = updated.parent_id || this.findParentId(caregiver);
    const all = readStorage<StudentProfile[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    writeStorage(
      STORAGE_KEYS.STUDENTS,
      all.map((s) => (s.id === cleanUpdated.id ? cleanUpdated : s))
    );
    return cleanUpdated;
  },

  async deleteStudent(studentId: string): Promise<void> {
    ensureSeeded();
    if (supabase) {
      await supabase.from('students').delete().eq('id', studentId);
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
      if (!error && data) {
        // Built-in lessons ship with the app; cloud rows add to or override them
        const cloud = data as Lesson[];
        const byId = new Map(cloud.map((l) => [l.id, l]));
        const builtInIds = new Set(INITIAL_LESSONS.map((l) => l.id));
        return [
          ...INITIAL_LESSONS.map((l) => byId.get(l.id) || l),
          ...cloud.filter((l) => !builtInIds.has(l.id)),
        ];
      }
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
      id: `lesson-custom-${crypto.randomUUID()}`,
      order_index: lessons.length + 1,
    };
    if (supabase) {
      const { data, error } = await supabase.from('lessons').insert(created).select().single();
      if (!error && data) return data as Lesson;
    }
    writeStorage(STORAGE_KEYS.LESSONS, [...lessons, created]);
    return created;
  },

  async updateLesson(updated: Lesson): Promise<Lesson> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase
        .from('lessons')
        .upsert(updated)
        .select()
        .single();
      if (!error && data) return data as Lesson;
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
      if (!error && data) {
        const cloud = data as Activity[];
        const byId = new Map(cloud.map((a) => [a.id, a]));
        const builtInIds = new Set(INITIAL_ACTIVITIES.map((a) => a.id));
        return [
          ...INITIAL_ACTIVITIES.map((a) => byId.get(a.id) || a),
          ...cloud.filter((a) => !builtInIds.has(a.id)),
        ];
      }
    }
    return readStorage<Activity[]>(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
  },

  async updateActivity(updated: Activity): Promise<Activity> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase
        .from('activities')
        .upsert(updated)
        .select()
        .single();
      if (!error && data) return data as Activity;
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
      if (!error && data) return data as LearningRecord[];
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
      id: `rec-${crypto.randomUUID()}`,
      completed_at: new Date().toISOString(),
    };
    if (supabase) {
      const { data, error } = await supabase
        .from('learning_records')
        .insert(created)
        .select()
        .single();
      if (!error && data) return data as LearningRecord;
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
      if (!error && data) return data as Reward[];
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
      id: `rew-${crypto.randomUUID()}`,
      earned_at: new Date().toISOString(),
    };
    if (supabase) {
      const { data, error } = await supabase.from('rewards').insert(created).select().single();
      if (!error && data) return data as Reward;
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
