import { INITIAL_ACTIVITIES, INITIAL_LESSONS } from '../data/seedLessons';
import {
  DEMO_USERS,
  INITIAL_GOALS,
  INITIAL_RECORDS,
  INITIAL_REWARDS,
  INITIAL_STUDENTS,
} from '../data/seedUsersAndRecords';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AccessibilitySettings,
  Activity,
  LearningGoal,
  LearningRecord,
  Lesson,
  Reward,
  StudentMessage,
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
  MESSAGES: 'bs_messages_v1',
  GOALS: 'bs_goals_v1',
  OUTBOX: 'bs_outbox_v1',
  CLOUD_CACHE: 'bs_cloud_cache_v1',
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
  if (!localStorage.getItem(STORAGE_KEYS.GOALS)) {
    writeStorage(STORAGE_KEYS.GOALS, INITIAL_GOALS);
  }
}

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  language: 'en',
  fontSize: 'normal',
  theme: 'night',
  look: 2,
  reducedMotion: false,
  audioEnabled: true,
  soundEffectsEnabled: true,
  speechRate: 'slow',
  backgroundMusicEnabled: false,
};

// ---------------------------------------------------------------- offline support (cloud mode)
// The last data seen is kept so learning works without internet, and new results wait in an
// outbox until the connection returns.

interface OutboxItem {
  userId: string;
  table: 'learning_records' | 'rewards' | 'students';
  row: { id: string };
}

/** True when the request never reached the server, as opposed to being refused by it. */
function isNetworkError(error: { message?: string } | null): boolean {
  if (!error) return false;
  return !navigator.onLine || /fetch|network|load failed/i.test(error.message || '');
}

export function readCloudCache<T>(name: string): T | null {
  return readStorage<Record<string, T>>(STORAGE_KEYS.CLOUD_CACHE, {})[name] ?? null;
}

export function writeCloudCache<T>(name: string, value: T): void {
  // After sign-out nothing about a child may be written back to this device
  if (name !== 'user' && !readCloudCache('user')) return;
  writeStorage(STORAGE_KEYS.CLOUD_CACHE, {
    ...readStorage<Record<string, unknown>>(STORAGE_KEYS.CLOUD_CACHE, {}),
    [name]: value,
  });
}

function withPending<T extends { id: string }>(table: OutboxItem['table'], rows: T[]): T[] {
  const waiting = readStorage<OutboxItem[]>(STORAGE_KEYS.OUTBOX, [])
    .filter((i) => i.table === table)
    .map((i) => i.row as unknown as T);
  const ids = new Set(waiting.map((r) => r.id));
  return [...waiting, ...rows.filter((r) => !ids.has(r.id))];
}

function queueForLater(table: OutboxItem['table'], row: { id: string }): void {
  const userId = readCloudCache<UserProfile>('user')?.id || '';
  const rest = readStorage<OutboxItem[]>(STORAGE_KEYS.OUTBOX, []).filter(
    (i) => !(i.table === table && i.row.id === row.id)
  );
  writeStorage(STORAGE_KEYS.OUTBOX, [...rest, { userId, table, row }]);
}

export const dataService = {
  /** Sends anything saved while offline. Rows the server refuses are dropped, not retried forever. */
  async flushOutbox(userId: string): Promise<void> {
    if (!supabase) return;
    for (const item of readStorage<OutboxItem[]>(STORAGE_KEYS.OUTBOX, [])) {
      if (item.userId !== userId) continue;
      const { error } =
        item.table === 'students'
          ? await supabase.from('students').update(item.row).eq('id', item.row.id)
          : await supabase.from(item.table).insert(item.row);
      if (isNetworkError(error)) return;
      writeStorage(
        STORAGE_KEYS.OUTBOX,
        readStorage<OutboxItem[]>(STORAGE_KEYS.OUTBOX, []).filter(
          (i) => !(i.table === item.table && i.row.id === item.row.id)
        )
      );
    }
  },

  pendingCount(): number {
    return readStorage<OutboxItem[]>(STORAGE_KEYS.OUTBOX, []).length;
  },

  isCloudMode(): boolean {
    return isSupabaseConfigured && supabase !== null;
  },

  getAccessibilitySettings(): AccessibilitySettings {
    // Settings saved by an older version may miss newer choices
    const saved = readStorage<Partial<AccessibilitySettings>>(STORAGE_KEYS.ACCESSIBILITY, {});
    // Day used to be the look everyone started with, so move it to the space look once
    if (!saved.look && saved.theme === 'calm') delete saved.theme;
    return { ...DEFAULT_ACCESSIBILITY, ...saved, look: 2 };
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
      if (!viewer) return [];
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) return withPending('students', readCloudCache<StudentProfile[]>('students') || []);
      writeCloudCache('students', data);
      return data as StudentProfile[];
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
      const { error } = await supabase.from('students').upsert(student);
      if (error) throw new Error('Could not restore the student.');
      return student;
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
      if (!isNetworkError(error)) throw new Error('Could not save. Please try again.');
      queueForLater('students', cleanUpdated);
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
      const { error } = await supabase.from('students').delete().eq('id', studentId);
      if (error) throw new Error('Could not remove the student. Please try again.');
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
      if (error || !data) throw new Error('Could not save. Please check your internet and try again.');
      return data as Lesson;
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
      if (error || !data) throw new Error('Could not save. Please check your internet and try again.');
      return data as Lesson;
    }
    const lessons = readStorage<Lesson[]>(STORAGE_KEYS.LESSONS, INITIAL_LESSONS);
    writeStorage(
      STORAGE_KEYS.LESSONS,
      lessons.map((l) => (l.id === updated.id ? updated : l))
    );
    return updated;
  },

  /** Only for lessons a teacher added; built-in lessons can be turned off instead. */
  async deleteLesson(lessonId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('lessons').delete().eq('id', lessonId);
      if (error) throw new Error('Could not delete the lesson. Please try again.');
      return;
    }
    writeStorage(
      STORAGE_KEYS.LESSONS,
      readStorage<Lesson[]>(STORAGE_KEYS.LESSONS, INITIAL_LESSONS).filter((l) => l.id !== lessonId)
    );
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
      if (error || !data) throw new Error('Could not save. Please check your internet and try again.');
      return data as Activity;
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
      if (error) return withPending('learning_records', readCloudCache<LearningRecord[]>('records') || []);
      writeCloudCache('records', data);
      return data as LearningRecord[];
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
      if (!isNetworkError(error)) throw new Error('Could not save this result.');
      queueForLater('learning_records', created);
      return created;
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
      if (error) return withPending('rewards', readCloudCache<Reward[]>('rewards') || []);
      writeCloudCache('rewards', data);
      return data as Reward[];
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
      if (!isNetworkError(error)) throw new Error('Could not save this reward.');
      queueForLater('rewards', created);
      return created;
    }
    const all = readStorage<Reward[]>(STORAGE_KEYS.REWARDS, INITIAL_REWARDS);
    writeStorage(STORAGE_KEYS.REWARDS, [created, ...all]);
    return created;
  },

  // --- GOALS set by teachers ---
  async getGoals(studentIds: string[]): Promise<LearningGoal[]> {
    ensureSeeded();
    if (supabase) {
      const { data, error } = await supabase.from('learning_goals').select('*').in('student_id', studentIds);
      if (error) return readCloudCache<LearningGoal[]>('goals') || [];
      writeCloudCache('goals', data);
      return data as LearningGoal[];
    }
    return readStorage<LearningGoal[]>(STORAGE_KEYS.GOALS, INITIAL_GOALS).filter((g) =>
      studentIds.includes(g.student_id)
    );
  },

  /** Adds a goal, or replaces the one with the same id. */
  async saveGoal(goal: LearningGoal): Promise<LearningGoal> {
    if (supabase) {
      const { data, error } = await supabase.from('learning_goals').upsert(goal).select().single();
      if (error?.code === 'PGRST205') {
        throw new Error('Goals are not set up in the database yet. Please run supabase/goals.sql.');
      }
      if (error || !data) throw new Error('Could not save the goal. Please check your internet and try again.');
      return data as LearningGoal;
    }
    const rest = readStorage<LearningGoal[]>(STORAGE_KEYS.GOALS, INITIAL_GOALS).filter((g) => g.id !== goal.id);
    writeStorage(STORAGE_KEYS.GOALS, [...rest, goal]);
    return goal;
  },

  async deleteGoal(goalId: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('learning_goals').delete().eq('id', goalId);
      if (error) throw new Error('Could not delete the goal. Please try again.');
      return;
    }
    writeStorage(
      STORAGE_KEYS.GOALS,
      readStorage<LearningGoal[]>(STORAGE_KEYS.GOALS, INITIAL_GOALS).filter((g) => g.id !== goalId)
    );
  },

  // --- NOTES between teacher and parent ---
  async getMessages(studentId: string): Promise<StudentMessage[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('student_messages')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: true });
      if (error) throw new Error('Could not load notes. Please check your internet.');
      return data as StudentMessage[];
    }
    return readStorage<StudentMessage[]>(STORAGE_KEYS.MESSAGES, []).filter(
      (m) => m.student_id === studentId
    );
  },

  async sendMessage(studentId: string, body: string, author: UserProfile): Promise<StudentMessage> {
    if (supabase) {
      const { data, error } = await supabase
        .from('student_messages')
        .insert({ student_id: studentId, body: body.trim() })
        .select()
        .single();
      if (error) throw new Error('Could not send the note. Please try again.');
      return data as StudentMessage;
    }
    const message: StudentMessage = {
      id: `msg-${crypto.randomUUID()}`,
      student_id: studentId,
      author_id: author.id,
      author_name: author.name,
      author_role: author.role,
      body: body.trim(),
      created_at: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.MESSAGES, [
      ...readStorage<StudentMessage[]>(STORAGE_KEYS.MESSAGES, []),
      message,
    ]);
    return message;
  },

  resetDemoData(): void {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    ensureSeeded();
  },
};
