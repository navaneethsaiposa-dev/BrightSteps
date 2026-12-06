import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { evaluateAdaptiveDifficulty } from '../services/adaptiveEngine';
import { dataService } from '../services/dataService';
import { supabase } from '../lib/supabase';
import {
  Activity,
  AdaptiveFeedback,
  DifficultyLevel,
  LearningRecord,
  Lesson,
  ModuleCategory,
  Reward,
  StudentProfile,
  UserProfile,
  UserRole,
} from '../types/database';

export type AppScreen =
  | 'welcome'
  | 'student_select'
  | 'student_dashboard'
  | 'student_module'
  | 'student_rewards'
  | 'portal_auth'
  | 'portal_dashboard';

interface UndoableAction {
  label: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
}

export interface ActivityUndoRedoHandlers {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  undoLabel?: string;
  redoLabel?: string;
}

interface AppContextValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  selectedCategory: ModuleCategory;
  setSelectedCategory: (cat: ModuleCategory) => void;
  currentUser: UserProfile | null;
  students: StudentProfile[];
  activeStudent: StudentProfile | null;
  selectActiveStudent: (studentId: string) => void;
  lessons: Lesson[];
  activities: Activity[];
  records: LearningRecord[];
  rewards: Reward[];
  isLoading: boolean;
  isOffline: boolean;
  refreshAll: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ user?: UserProfile; error?: string }>;
  signInDemo: (role: UserRole) => Promise<void>;
  register: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    consentAccepted: boolean;
  }) => Promise<{ user?: UserProfile; error?: string }>;
  signOut: () => Promise<void>;
  recordAttemptAndAdapt: (params: {
    lesson: Lesson;
    activity?: Activity | null;
    activityName: string;
    score: number;
    attemptsUsed: number;
    correctCount: number;
    incorrectCount: number;
    timeTakenSeconds: number;
  }) => Promise<{
    adaptiveFeedback: AdaptiveFeedback;
    newRewards: Reward[];
  }>;
  createStudentProfile: (
    input: Omit<
      StudentProfile,
      'id' | 'created_at' | 'consecutive_correct' | 'consecutive_incorrect' | 'streak_days'
    >,
    credentials?: { loginEmail?: string; loginPassword?: string }
  ) => Promise<{ student?: StudentProfile; error?: string }>;
  updateStudentProfile: (
    student: StudentProfile,
    credentials?: { loginEmail?: string; loginPassword?: string }
  ) => Promise<void>;
  deleteStudentProfile: (studentId: string) => Promise<void>;
  updateStudentDifficulty: (
    studentId: string,
    level: DifficultyLevel,
    adaptiveEnabled: boolean
  ) => Promise<void>;
  assignModules: (studentId: string, modules: ModuleCategory[]) => Promise<void>;
  createCustomLesson: (input: Omit<Lesson, 'id' | 'order_index'>) => Promise<Lesson>;
  updateLessonItem: (lesson: Lesson) => Promise<void>;
  toggleActivityEnabled: (activity: Activity) => Promise<void>;
  // Global & contextual Undo/Redo
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string;
  redoLabel: string;
  historyNotice: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  setActivityUndoRedo: (handlers: ActivityUndoRedoHandlers | null) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [selectedCategory, setSelectedCategory] = useState<ModuleCategory>('alphabets');
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() =>
    dataService.getCurrentUser()
  );
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(() =>
    dataService.getActiveStudentId()
  );
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Portal undo/redo history stacks
  const [undoStack, setUndoStack] = useState<UndoableAction[]>([]);
  const [redoStack, setRedoStack] = useState<UndoableAction[]>([]);
  const [historyNotice, setHistoryNotice] = useState('');
  const [activityUndoRedo, setActivityUndoRedo] = useState<ActivityUndoRedoHandlers | null>(
    null
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setHistoryNotice(msg);
    window.setTimeout(() => {
      setHistoryNotice((curr) => (curr === msg ? '' : curr));
    }, 3500);
  }, []);

  const pushUndoable = useCallback((action: UndoableAction) => {
    setUndoStack((prev) => [...prev.slice(-19), action]);
    setRedoStack([]);
  }, []);

  const refreshAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const user = await dataService.getCurrentUserAsync();
      setCurrentUser(user);
      const [loadedStudents, loadedLessons, loadedActivities] = await Promise.all([
        dataService.getStudents(user),
        dataService.getLessons(),
        dataService.getActivities(),
      ]);
      setStudents(loadedStudents);
      setLessons(loadedLessons);
      setActivities(loadedActivities);

      const studentIds = loadedStudents.map((s) => s.id);
      const [loadedRecords, loadedRewards] = await Promise.all([
        dataService.getLearningRecords(studentIds.length > 0 ? studentIds : undefined),
        dataService.getRewards(studentIds.length > 0 ? studentIds : undefined),
      ]);
      setRecords(loadedRecords);
      setRewards(loadedRewards);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Keep a lightweight presence heartbeat so the admin dashboard can estimate who is online.
  useEffect(() => {
    const client = supabase;
    if (!client || !currentUser?.id) return;

    const heartbeat = () => {
      if (document.visibilityState !== 'visible') return;
      void client.rpc('record_user_presence').then(({ error }) => {
        if (error) console.warn('BrightSteps presence update failed:', error.message);
      });
    };

    heartbeat();
    const interval = window.setInterval(heartbeat, 60_000);
    window.addEventListener('focus', heartbeat);
    document.addEventListener('visibilitychange', heartbeat);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', heartbeat);
      document.removeEventListener('visibilitychange', heartbeat);
    };
  }, [currentUser?.id]);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_IN' || new URLSearchParams(window.location.search).get('auth') !== 'google') return;
      window.setTimeout(() => {
        void (async () => {
          try {
            const user = await dataService.getCurrentUserAsync();
            setCurrentUser(user);
            await refreshAll();
            if (user) setScreen(user.role === 'student' ? 'student_dashboard' : 'portal_dashboard');
            window.history.replaceState({}, document.title, window.location.pathname);
          } catch {
            setScreen('portal_auth');
          }
        })();
      }, 0);
    });
    return () => subscription.unsubscribe();
  }, [refreshAll]);

  const activeStudent =
    students.find((s) => s.id === activeStudentId) || students[0] || null;

  const selectActiveStudent = (studentId: string) => {
    setActiveStudentId(studentId);
    dataService.setActiveStudentId(studentId);
  };

  const signIn = async (email: string, password: string) => {
    const res = await dataService.signIn(email, password);
    if (res.user) {
      setCurrentUser(res.user);
      await refreshAll();
      return { user: res.user };
    }
    return { error: res.error || 'Unable to sign in.' };
  };

  const signInDemo = async (role: UserRole) => {
    if (dataService.isCloudMode()) {
      throw new Error('Demo accounts are disabled in cloud mode. Please use a registered account.');
    }
    const user = await dataService.signInAsDemoRole(role);
    setCurrentUser(user);
    await refreshAll();
    if (role === 'student') {
      setScreen('student_select');
    } else {
      setScreen('portal_dashboard');
    }
  };

  const register = async (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    consentAccepted: boolean;
  }) => {
    const res = await dataService.registerUser(params);
    if (res.user) {
      setCurrentUser(res.user);
      await refreshAll();
      return { user: res.user };
    }
    return { error: res.error || 'Registration failed.' };
  };

  const signOut = async () => {
    await dataService.signOut();
    setCurrentUser(null);
    setUndoStack([]);
    setRedoStack([]);
    await refreshAll();
    setScreen('welcome');
  };

  const recordAttemptAndAdapt = async (params: {
    lesson: Lesson;
    activity?: Activity | null;
    activityName: string;
    score: number;
    attemptsUsed: number;
    correctCount: number;
    incorrectCount: number;
    timeTakenSeconds: number;
  }) => {
    const student = activeStudent;
    if (!student) {
      throw new Error('No active student profile selected.');
    }

    const wasCorrectFirstTry = params.attemptsUsed === 1 && params.incorrectCount === 0;

    const newRecord = await dataService.addLearningRecord({
      student_id: student.id,
      lesson_id: params.lesson.id,
      activity_id: params.activity?.id || null,
      category: params.lesson.category,
      activity_name: params.activityName,
      score: params.score,
      attempts: params.attemptsUsed,
      correct_count: params.correctCount,
      incorrect_count: params.incorrectCount,
      time_taken: params.timeTakenSeconds,
      completion_status: params.score >= 60 ? 'completed' : 'needs_practice',
      difficulty_at_attempt: student.learning_level,
    });

    const { updatedStudent, feedback } = evaluateAdaptiveDifficulty(student, {
      wasCorrectFirstTry,
      attemptsUsed: params.attemptsUsed,
      timeTakenSeconds: params.timeTakenSeconds,
    });

    await dataService.updateStudent(updatedStudent);

    const existingRewards = rewards.filter((r) => r.student_id === student.id);
    const studentRecordsAfter = [newRecord, ...records.filter((r) => r.student_id === student.id)];
    const newlyEarned: Reward[] = [];

    const starReward = await dataService.addReward({
      student_id: student.id,
      reward_type: 'star',
      reward_name: `${params.lesson.title} Star`,
      description: `Completed ${params.activityName}!`,
      icon_name: 'star',
    });
    newlyEarned.push(starReward);

    const hasMilestone5 = existingRewards.some((r) => r.reward_name === '5 Lessons Champion');
    if (studentRecordsAfter.length >= 5 && !hasMilestone5) {
      const m5 = await dataService.addReward({
        student_id: student.id,
        reward_type: 'milestone',
        reward_name: '5 Lessons Champion',
        description: 'Completed 5 interactive learning activities!',
        icon_name: 'trophy',
      });
      newlyEarned.push(m5);
    }

    if (feedback.reason === 'level_up') {
      const lvlBadge = await dataService.addReward({
        student_id: student.id,
        reward_type: 'badge',
        reward_name: `Level Up: ${feedback.newLevel.toUpperCase()}`,
        description: `Stepped up to ${feedback.newLevel} difficulty!`,
        icon_name: 'sparkles',
      });
      newlyEarned.push(lvlBadge);
    }

    setRecords((prev) => [newRecord, ...prev]);
    setRewards((prev) => [...newlyEarned, ...prev]);
    setStudents((prev) => prev.map((s) => (s.id === updatedStudent.id ? updatedStudent : s)));

    return {
      adaptiveFeedback: feedback,
      newRewards: newlyEarned,
    };
  };

  const createStudentProfile = async (
    input: Omit<
      StudentProfile,
      'id' | 'created_at' | 'consecutive_correct' | 'consecutive_incorrect' | 'streak_days'
    >,
    credentials?: { loginEmail?: string; loginPassword?: string }
  ) => {
    const res = await dataService.createStudent(input, credentials);
    if (res.error || !res.student) {
      return { error: res.error || 'Could not create student profile.' };
    }
    const created = res.student;
    setStudents((prev) => [...prev, created]);
    pushUndoable({
      label: `Add student "${created.name}"`,
      undo: async () => {
        await dataService.deleteStudent(created.id);
        setStudents((prev) => prev.filter((s) => s.id !== created.id));
      },
      redo: async () => {
        await dataService.restoreStudent(created);
        setStudents((prev) => [...prev, created]);
      },
    });
    return { student: created };
  };

  const updateStudentProfile = async (
    student: StudentProfile,
    credentials?: { loginEmail?: string; loginPassword?: string }
  ) => {
    const previous = students.find((s) => s.id === student.id);
    const saved = await dataService.updateStudent(student, credentials);
    setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
    if (previous) {
      pushUndoable({
        label: `Edit student "${saved.name}"`,
        undo: async () => {
          await dataService.updateStudent(previous);
          setStudents((prev) => prev.map((s) => (s.id === previous.id ? previous : s)));
        },
        redo: async () => {
          await dataService.updateStudent(saved);
          setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
        },
      });
    }
  };

  const deleteStudentProfile = async (studentId: string) => {
    const previous = students.find((s) => s.id === studentId);
    await dataService.deleteStudent(studentId);
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    if (previous) {
      pushUndoable({
        label: `Remove student "${previous.name}"`,
        undo: async () => {
          await dataService.restoreStudent(previous);
          setStudents((prev) => [...prev, previous]);
        },
        redo: async () => {
          await dataService.deleteStudent(previous.id);
          setStudents((prev) => prev.filter((s) => s.id !== previous.id));
        },
      });
    }
  };

  const updateStudentDifficulty = async (
    studentId: string,
    level: DifficultyLevel,
    adaptiveEnabled: boolean
  ) => {
    const previous = students.find((s) => s.id === studentId);
    const saved = await dataService.setStudentDifficulty(studentId, level, adaptiveEnabled);
    if (saved) {
      setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      if (previous) {
        pushUndoable({
          label: `Change difficulty for "${saved.name}"`,
          undo: async () => {
            await dataService.updateStudent(previous);
            setStudents((prev) => prev.map((s) => (s.id === previous.id ? previous : s)));
          },
          redo: async () => {
            await dataService.updateStudent(saved);
            setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
          },
        });
      }
    }
  };

  const assignModules = async (studentId: string, modules: ModuleCategory[]) => {
    const previous = students.find((s) => s.id === studentId);
    const saved = await dataService.assignModulesToStudent(studentId, modules);
    if (saved) {
      setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      if (previous) {
        pushUndoable({
          label: `Update modules for "${saved.name}"`,
          undo: async () => {
            await dataService.updateStudent(previous);
            setStudents((prev) => prev.map((s) => (s.id === previous.id ? previous : s)));
          },
          redo: async () => {
            await dataService.updateStudent(saved);
            setStudents((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
          },
        });
      }
    }
  };

  const createCustomLesson = async (input: Omit<Lesson, 'id' | 'order_index'>) => {
    const created = await dataService.createLesson(input);
    setLessons((prev) => [...prev, created]);
    pushUndoable({
      label: `Add lesson "${created.title}"`,
      undo: async () => {
        const disabled = { ...created, is_enabled: false };
        await dataService.updateLesson(disabled);
        setLessons((prev) => prev.map((l) => (l.id === created.id ? disabled : l)));
      },
      redo: async () => {
        const enabled = { ...created, is_enabled: true };
        await dataService.updateLesson(enabled);
        setLessons((prev) => prev.map((l) => (l.id === created.id ? enabled : l)));
      },
    });
    return created;
  };

  const updateLessonItem = async (lesson: Lesson) => {
    const previous = lessons.find((l) => l.id === lesson.id);
    const saved = await dataService.updateLesson(lesson);
    setLessons((prev) => prev.map((l) => (l.id === saved.id ? saved : l)));
    if (previous) {
      pushUndoable({
        label: `Update lesson "${saved.title}"`,
        undo: async () => {
          await dataService.updateLesson(previous);
          setLessons((prev) => prev.map((l) => (l.id === previous.id ? previous : l)));
        },
        redo: async () => {
          await dataService.updateLesson(saved);
          setLessons((prev) => prev.map((l) => (l.id === saved.id ? saved : l)));
        },
      });
    }
  };

  const toggleActivityEnabled = async (activity: Activity) => {
    const saved = await dataService.updateActivity({
      ...activity,
      is_enabled: !activity.is_enabled,
    });
    setActivities((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
    pushUndoable({
      label: `Toggle activity "${activity.activity_type.replace('_', ' ')}"`,
      undo: async () => {
        await dataService.updateActivity(activity);
        setActivities((prev) => prev.map((a) => (a.id === activity.id ? activity : a)));
      },
      redo: async () => {
        await dataService.updateActivity(saved);
        setActivities((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
      },
    });
  };

  const isModuleScreen = screen === 'student_module';

  const canUndo = isModuleScreen && activityUndoRedo
    ? activityUndoRedo.canUndo
    : undoStack.length > 0;
  const canRedo = isModuleScreen && activityUndoRedo
    ? activityUndoRedo.canRedo
    : redoStack.length > 0;

  const undoLabel =
    isModuleScreen && activityUndoRedo
      ? activityUndoRedo.undoLabel || 'Undo step'
      : undoStack[undoStack.length - 1]?.label || 'Nothing to undo';

  const redoLabel =
    isModuleScreen && activityUndoRedo
      ? activityUndoRedo.redoLabel || 'Redo step'
      : redoStack[redoStack.length - 1]?.label || 'Nothing to redo';

  const undo = useCallback(async () => {
    if (screen === 'student_module' && activityUndoRedo) {
      if (activityUndoRedo.canUndo) {
        activityUndoRedo.undo();
      }
      return;
    }
    if (undoStack.length === 0) return;
    const action = undoStack[undoStack.length - 1];
    await action.undo();
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, action]);
    showNotice(`Undid: ${action.label}`);
  }, [screen, activityUndoRedo, undoStack, showNotice]);

  const redo = useCallback(async () => {
    if (screen === 'student_module' && activityUndoRedo) {
      if (activityUndoRedo.canRedo) {
        activityUndoRedo.redo();
      }
      return;
    }
    if (redoStack.length === 0) return;
    const action = redoStack[redoStack.length - 1];
    await action.redo();
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, action]);
    showNotice(`Redid: ${action.label}`);
  }, [screen, activityUndoRedo, redoStack, showNotice]);

  // Global keyboard shortcuts: Ctrl+Z / Ctrl+Y (Cmd+Z / Cmd+Shift+Z on macOS)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return (
    <AppContext.Provider
      value={{
        screen,
        setScreen,
        selectedCategory,
        setSelectedCategory,
        currentUser,
        students,
        activeStudent,
        selectActiveStudent,
        lessons,
        activities,
        records,
        rewards,
        isLoading,
        isOffline,
        refreshAll,
        signIn,
        signInDemo,
        register,
        signOut,
        recordAttemptAndAdapt,
        createStudentProfile,
        updateStudentProfile,
        deleteStudentProfile,
        updateStudentDifficulty,
        assignModules,
        createCustomLesson,
        updateLessonItem,
        toggleActivityEnabled,
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        historyNotice,
        undo,
        redo,
        setActivityUndoRedo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}