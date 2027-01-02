import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { MODULE_METADATA } from '../data/seedLessons';
import { evaluateAdaptiveDifficulty } from '../services/adaptiveEngine';
import { streakDays } from '../services/progress';
import { audioService } from '../services/audioService';
import { authService } from '../services/authService';
import { dataService } from '../services/dataService';
import {
  Activity,
  AdaptiveFeedback,
  AuthDoor,
  DifficultyLevel,
  LearningGoal,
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
  | 'student_games'
  | 'portal_auth'
  | 'portal_dashboard';

interface UndoableAction {
  label: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
}

interface AppContextValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  selectedCategory: ModuleCategory;
  setSelectedCategory: (cat: ModuleCategory) => void;
  /** Lesson to open first in the lesson screen; null means the first unfinished one. */
  startLessonId: string | null;
  setStartLessonId: (id: string | null) => void;
  currentUser: UserProfile | null;
  students: StudentProfile[];
  activeStudent: StudentProfile | null;
  selectActiveStudent: (studentId: string) => void;
  lessons: Lesson[];
  activities: Activity[];
  records: LearningRecord[];
  rewards: Reward[];
  goals: LearningGoal[];
  isLoading: boolean;
  isOffline: boolean;
  refreshAll: (quiet?: boolean) => Promise<void>;
  /** Which sign-in page 'portal_auth' shows. */
  authDoor: AuthDoor;
  openAuth: (door: AuthDoor) => void;
  /** Opens the app for a user whose account is fully verified. */
  enterAs: (user: UserProfile) => Promise<void>;
  signInDemo: (role: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
  recordAttemptAndAdapt: (params: {
    lesson: Pick<Lesson, 'id' | 'title' | 'category'>;
    /** False for the extra games, which should not change the learning level. */
    adapt?: boolean;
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
    >
  ) => Promise<{ student?: StudentProfile; error?: string }>;
  updateStudentProfile: (student: StudentProfile) => Promise<void>;
  deleteStudentProfile: (studentId: string) => Promise<void>;
  updateStudentDifficulty: (
    studentId: string,
    level: DifficultyLevel,
    adaptiveEnabled: boolean
  ) => Promise<void>;
  assignModules: (studentId: string, modules: ModuleCategory[]) => Promise<void>;
  createCustomLesson: (input: Omit<Lesson, 'id' | 'order_index'>) => Promise<Lesson>;
  updateLessonItem: (lesson: Lesson) => Promise<void>;
  deleteCustomLesson: (lesson: Lesson) => Promise<void>;
  toggleActivityEnabled: (activity: Activity) => Promise<void>;
  /** Adds a goal, or saves changes to one. */
  saveGoal: (goal: LearningGoal) => Promise<void>;
  deleteGoal: (goal: LearningGoal) => Promise<void>;
  // Global & contextual Undo/Redo
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string;
  redoLabel: string;
  historyNotice: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  /** Runs a save and shows a message if it fails. */
  attempt: (action: () => Promise<unknown>) => Promise<boolean>;
}

/** Each screen has its own address, so Back, Forward and Refresh work as people expect. */
const SCREEN_PATHS: Record<AppScreen, string> = {
  welcome: '',
  student_select: 'choose',
  student_dashboard: 'learn',
  student_module: 'lesson',
  student_rewards: 'rewards',
  student_games: 'games',
  portal_auth: 'sign-in',
  portal_dashboard: 'portal',
};

function readAddress(): { screen: AppScreen; detail: string } {
  const [path, detail = ''] = window.location.hash.replace(/^#\/?/, '').split('/');
  const match = (Object.keys(SCREEN_PATHS) as AppScreen[]).find((k) => SCREEN_PATHS[k] === path);
  return { screen: match || 'welcome', detail };
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [screen, setScreen] = useState<AppScreen>(() => readAddress().screen);
  const [authDoor, setAuthDoor] = useState<AuthDoor>(() =>
    readAddress().detail === 'staff' ? 'staff' : 'family'
  );
  const [selectedCategory, setSelectedCategory] = useState<ModuleCategory>(() => {
    const { detail } = readAddress();
    return detail in MODULE_METADATA ? (detail as ModuleCategory) : 'alphabets';
  });
  const [startLessonId, setStartLessonId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(() =>
    dataService.getActiveStudentId()
  );
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [goals, setGoals] = useState<LearningGoal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const refreshQuietly = useRef<(() => Promise<void>) | null>(null);

  // Portal undo/redo history stacks
  const [undoStack, setUndoStack] = useState<UndoableAction[]>([]);
  const [redoStack, setRedoStack] = useState<UndoableAction[]>([]);
  const [historyNotice, setHistoryNotice] = useState('');

  // Keep the address bar and the screen in step
  useEffect(() => {
    const detail =
      screen === 'student_module' ? selectedCategory : screen === 'portal_auth' ? authDoor : '';
    const hash = `#/${SCREEN_PATHS[screen]}${detail ? `/${detail}` : ''}`;
    if (window.location.hash !== hash && !(screen === 'welcome' && !window.location.hash)) {
      window.history.pushState(null, '', hash);
    }
    window.scrollTo(0, 0);
  }, [screen, selectedCategory, authDoor]);

  useEffect(() => {
    const onPop = () => {
      const { screen: next, detail } = readAddress();
      if (next === 'student_module' && detail in MODULE_METADATA) {
        setSelectedCategory(detail as ModuleCategory);
      }
      if (next === 'portal_auth') setAuthDoor(detail === 'staff' ? 'staff' : 'family');
      setScreen(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      refreshQuietly.current?.();
    };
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

  const attempt = useCallback(
    async (action: () => Promise<unknown>) => {
      try {
        await action();
        return true;
      } catch (e) {
        showNotice(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
        return false;
      }
    },
    [showNotice]
  );

  const pushUndoable = useCallback((action: UndoableAction) => {
    setUndoStack((prev) => [...prev.slice(-19), action]);
    setRedoStack([]);
  }, []);

  const refreshAll = useCallback(async (quiet = false) => {
    if (!quiet) setIsLoading(true);
    try {
      const user = await authService.restoreSession();
      setCurrentUser(user);
      if (user) await dataService.flushOutbox(user.id);
      const [loadedStudents, loadedLessons, loadedActivities] = await Promise.all([
        dataService.getStudents(user),
        dataService.getLessons(),
        dataService.getActivities(),
      ]);
      setStudents(loadedStudents);
      setLessons(loadedLessons);
      setActivities(loadedActivities);

      const studentIds = loadedStudents.map((s) => s.id);
      if (dataService.isCloudMode() && studentIds.length === 0) {
        setRecords([]);
        setRewards([]);
        setGoals([]);
        return;
      }
      const [loadedRecords, loadedRewards, loadedGoals] = await Promise.all([
        dataService.getLearningRecords(studentIds.length > 0 ? studentIds : undefined),
        dataService.getRewards(studentIds.length > 0 ? studentIds : undefined),
        dataService.getGoals(studentIds),
      ]);
      setRecords(loadedRecords);
      setRewards(loadedRewards);
      setGoals(loadedGoals);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Adults see new results when they come back to the tab
  useEffect(() => {
    refreshQuietly.current = () => refreshAll(true);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && screen === 'portal_dashboard') refreshAll(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshAll, screen]);

  // The portal is only for signed-in adults
  useEffect(() => {
    if (isLoading) return;
    if (screen === 'portal_dashboard' && (!currentUser || currentUser.role === 'student')) {
      setScreen(currentUser ? 'student_dashboard' : 'portal_auth');
    }
  }, [isLoading, screen, currentUser]);

  const activeStudent =
    students.find((s) => s.id === activeStudentId) || students[0] || null;

  useEffect(() => audioService.setNames(students.map((s) => s.name)), [students]);

  const selectActiveStudent = (studentId: string) => {
    setActiveStudentId(studentId);
    dataService.setActiveStudentId(studentId);
  };

  const openAuth = (door: AuthDoor) => {
    setAuthDoor(door);
    setScreen('portal_auth');
  };

  const enterAs = async (user: UserProfile) => {
    authService.startSession(user);
    setScreen(user.role === 'student' ? 'student_dashboard' : 'portal_dashboard');
    await refreshAll();
  };

  const signInDemo = async (role: UserRole) => {
    authService.signInAsDemoRole(role);
    setScreen(role === 'student' ? 'student_select' : 'portal_dashboard');
    await refreshAll();
  };

  const signOut = async () => {
    await authService.signOut();
    setCurrentUser(null);
    setUndoStack([]);
    setRedoStack([]);
    await refreshAll();
    setScreen('welcome');
  };

  const recordAttemptAndAdapt = async (params: {
    lesson: Pick<Lesson, 'id' | 'title' | 'category'>;
    adapt?: boolean;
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

    const { updatedStudent, feedback } = evaluateAdaptiveDifficulty(
      params.adapt === false ? { ...student, adaptive_enabled: false } : student,
      {
      wasCorrectFirstTry,
      attemptsUsed: params.attemptsUsed,
      timeTakenSeconds: params.timeTakenSeconds,
    });
    updatedStudent.adaptive_enabled = student.adaptive_enabled;

    const existingRewards = rewards.filter((r) => r.student_id === student.id);
    const studentRecordsAfter = [newRecord, ...records.filter((r) => r.student_id === student.id)];
    const newlyEarned: Reward[] = [];
    const newStreak = streakDays(studentRecordsAfter);
    updatedStudent.streak_days = Math.max(1, newStreak);

    const starReward = await dataService.addReward({
      student_id: student.id,
      reward_type: 'star',
      reward_name: `${params.lesson.title} Star`,
      description: `Completed ${params.activityName}!`,
      icon_name: 'star',
    });
    newlyEarned.push(starReward);

    for (const goal of [5, 10, 25, 50, 100]) {
      const name = `${goal} Lessons Champion`;
      if (studentRecordsAfter.length >= goal && !existingRewards.some((r) => r.reward_name === name)) {
        newlyEarned.push(
          await dataService.addReward({
            student_id: student.id,
            reward_type: 'milestone',
            reward_name: name,
            description: `Completed ${goal} learning activities!`,
            icon_name: 'trophy',
          })
        );
      }
    }

    if (feedback.reason === 'level_up') {
      const lvlBadge = await dataService.addReward({
        student_id: student.id,
        reward_type: 'badge',
        reward_name: `Level up: ${feedback.newLevel}`,
        description: `Stepped up to ${feedback.newLevel} difficulty!`,
        icon_name: 'sparkles',
      });
      newlyEarned.push(lvlBadge);
    }

    const streakName = `${newStreak} Day Streak`;
    if ([3, 7, 14, 30].includes(newStreak) && !existingRewards.some((r) => r.reward_name === streakName)) {
      newlyEarned.push(
        await dataService.addReward({
          student_id: student.id,
          reward_type: 'streak',
          reward_name: streakName,
          description: `Learned ${newStreak} days in a row!`,
          icon_name: 'flame',
        })
      );
    }

    await dataService.updateStudent(updatedStudent);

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
    >
  ) => {
    const res = await dataService.createStudent(input);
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

  const updateStudentProfile = async (student: StudentProfile) => {
    const previous = students.find((s) => s.id === student.id);
    const saved = await dataService.updateStudent(student);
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
    const saved =
      previous &&
      (await dataService.updateStudent({
        ...previous,
        learning_level: level,
        adaptive_enabled: adaptiveEnabled,
      }));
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
    const saved =
      previous && (await dataService.updateStudent({ ...previous, assigned_modules: modules }));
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

  const deleteCustomLesson = async (lesson: Lesson) => {
    await dataService.deleteLesson(lesson.id);
    setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
    // Older undo steps could bring the deleted lesson back
    setUndoStack([]);
    setRedoStack([]);
    showNotice(`Deleted "${lesson.title}"`);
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

  const putGoal = async (goal: LearningGoal) => {
    const saved = await dataService.saveGoal(goal);
    setGoals((prev) => [...prev.filter((g) => g.id !== saved.id), saved]);
  };
  const dropGoal = async (goal: LearningGoal) => {
    await dataService.deleteGoal(goal.id);
    setGoals((prev) => prev.filter((g) => g.id !== goal.id));
  };

  const saveGoal = async (goal: LearningGoal) => {
    const previous = goals.find((g) => g.id === goal.id);
    await putGoal(goal);
    pushUndoable({
      label: previous ? 'Change goal' : 'Add goal',
      undo: () => (previous ? putGoal(previous) : dropGoal(goal)),
      redo: () => putGoal(goal),
    });
  };

  const deleteGoal = async (goal: LearningGoal) => {
    await dropGoal(goal);
    pushUndoable({ label: 'Delete goal', undo: () => putGoal(goal), redo: () => dropGoal(goal) });
  };

  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;
  const undoLabel = undoStack[undoStack.length - 1]?.label || 'Nothing to undo';
  const redoLabel = redoStack[redoStack.length - 1]?.label || 'Nothing to redo';

  const undo = useCallback(async () => {
    if (undoStack.length === 0) return;
    const action = undoStack[undoStack.length - 1];
    try {
      await action.undo();
    } catch {
      showNotice('That could not be undone. Please try again.');
      return;
    }
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, action]);
    showNotice(`Undid: ${action.label}`);
  }, [undoStack, showNotice]);

  const redo = useCallback(async () => {
    if (redoStack.length === 0) return;
    const action = redoStack[redoStack.length - 1];
    try {
      await action.redo();
    } catch {
      showNotice('That could not be redone. Please try again.');
      return;
    }
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, action]);
    showNotice(`Redid: ${action.label}`);
  }, [redoStack, showNotice]);

  // Global keyboard shortcuts: Ctrl+Z / Ctrl+Y (Cmd+Z / Cmd+Shift+Z on macOS)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'portal_dashboard') return;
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
  }, [undo, redo, screen]);

  return (
    <AppContext.Provider
      value={{
        screen,
        setScreen,
        selectedCategory,
        setSelectedCategory,
        startLessonId,
        setStartLessonId,
        currentUser,
        students,
        activeStudent,
        selectActiveStudent,
        lessons,
        activities,
        records,
        rewards,
        goals,
        isLoading,
        isOffline,
        refreshAll,
        authDoor,
        openAuth,
        enterAs,
        signInDemo,
        signOut,
        recordAttemptAndAdapt,
        createStudentProfile,
        updateStudentProfile,
        deleteStudentProfile,
        updateStudentDifficulty,
        assignModules,
        createCustomLesson,
        updateLessonItem,
        deleteCustomLesson,
        toggleActivityEnabled,
        saveGoal,
        deleteGoal,
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        historyNotice,
        undo,
        redo,
        attempt,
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
