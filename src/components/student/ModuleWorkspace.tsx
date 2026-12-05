import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { MODULE_METADATA } from '../../data/seedLessons';
import { audioService } from '../../services/audioService';
import { MascotBanner } from '../common/MascotBanner';
import { VisualIllustration } from '../common/VisualIllustration';
import { GameEngine } from '../games/GameEngine';

export const ModuleWorkspace: React.FC = () => {
  const {
    selectedCategory,
    setScreen,
    lessons,
    activities,
    records,
    activeStudent,
    setActivityUndoRedo,
  } = useApp();
  const { speak } = useAccessibility();

  const meta = MODULE_METADATA[selectedCategory];

  const categoryLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.category === selectedCategory && l.is_enabled)
        .sort((a, b) => a.order_index - b.order_index),
    [lessons, selectedCategory]
  );

  const [lessonIdx, setLessonIdx] = useState(0);
  const [mode, setMode] = useState<'learn' | 'practice'>('learn');
  const [dailyStepIdx, setDailyStepIdx] = useState(0);
  const [objectSubFilter, setObjectSubFilter] = useState<string>('All');
  const [navUndoStack, setNavUndoStack] = useState<Array<{ lessonIdx: number; dailyStepIdx: number }>>([]);
  const [navRedoStack, setNavRedoStack] = useState<Array<{ lessonIdx: number; dailyStepIdx: number }>>([]);

  const filteredLessons = useMemo(() => {
    if (selectedCategory === 'objects' && objectSubFilter !== 'All') {
      return categoryLessons.filter((l) => l.sub_category === objectSubFilter);
    }
    return categoryLessons;
  }, [categoryLessons, selectedCategory, objectSubFilter]);

  const currentLesson = filteredLessons[lessonIdx] || filteredLessons[0];

  // Pick appropriate activity for current lesson & student difficulty
  const currentActivity = useMemo(() => {
    if (!currentLesson) return null;
    const lessonActs = activities.filter(
      (a) => a.lesson_id === currentLesson.id && a.is_enabled
    );
    if (lessonActs.length === 0) return null;
    const studentLevel = activeStudent?.learning_level || 'beginner';
    if (studentLevel === 'advanced' && lessonActs.length > 1) {
      return lessonActs[lessonActs.length - 1];
    }
    return lessonActs[0];
  }, [activities, currentLesson, activeStudent]);

  const completedLessonIds = useMemo(() => {
    if (!activeStudent) return new Set<string>();
    return new Set(
      records
        .filter((r) => r.student_id === activeStudent.id && r.completion_status === 'completed')
        .map((r) => r.lesson_id)
    );
  }, [records, activeStudent]);

  useEffect(() => {
    setLessonIdx(0);
    setMode('learn');
    setDailyStepIdx(0);
    setObjectSubFilter('All');
    setNavUndoStack([]);
    setNavRedoStack([]);
  }, [selectedCategory]);

  const navigateLearnState = useCallback(
    (nextLessonIdx: number, nextStepIdx = 0) => {
      setNavUndoStack((prev) => [...prev, { lessonIdx, dailyStepIdx }]);
      setNavRedoStack([]);
      setLessonIdx(nextLessonIdx);
      setDailyStepIdx(nextStepIdx);
    },
    [lessonIdx, dailyStepIdx]
  );

  useEffect(() => {
    if (mode !== 'learn') return;
    setActivityUndoRedo({
      canUndo: navUndoStack.length > 0,
      canRedo: navRedoStack.length > 0,
      undo: () => {
        if (navUndoStack.length === 0) return;
        const prev = navUndoStack[navUndoStack.length - 1];
        setNavRedoStack((r) => [...r, { lessonIdx, dailyStepIdx }]);
        setNavUndoStack((u) => u.slice(0, -1));
        setLessonIdx(prev.lessonIdx);
        setDailyStepIdx(prev.dailyStepIdx);
      },
      redo: () => {
        if (navRedoStack.length === 0) return;
        const next = navRedoStack[navRedoStack.length - 1];
        setNavUndoStack((u) => [...u, { lessonIdx, dailyStepIdx }]);
        setNavRedoStack((r) => r.slice(0, -1));
        setLessonIdx(next.lessonIdx);
        setDailyStepIdx(next.dailyStepIdx);
      },
      undoLabel: 'Previous lesson step',
      redoLabel: 'Next lesson step',
    });
    return () => {
      if (mode === 'learn') {
        setActivityUndoRedo(null);
      }
    };
  }, [mode, navUndoStack, navRedoStack, lessonIdx, dailyStepIdx, setActivityUndoRedo]);

  useEffect(() => {
    setDailyStepIdx(0);
    if (currentLesson && mode === 'learn') {
      speak(currentLesson.audio_reference);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLesson?.id, mode]);

  if (!currentLesson) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-center space-y-4">
        <p className="text-xl font-bold">No enabled lessons in this module yet.</p>
        <button
          type="button"
          onClick={() => setScreen('student_dashboard')}
          className="touch-target px-6 py-3 rounded-2xl bg-sky-600 text-white font-bold"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const dailySteps = currentLesson.lesson_content.steps || [];
  const activeStep = dailySteps[dailyStepIdx];

  const handleNextLesson = () => {
    audioService.playTap();
    setMode('learn');
    navigateLearnState((lessonIdx + 1) % filteredLessons.length, 0);
  };

  const handlePrevLesson = () => {
    audioService.playTap();
    setMode('learn');
    navigateLearnState((lessonIdx - 1 + filteredLessons.length) % filteredLessons.length, 0);
  };

  const objectCategories = [
    'All',
    'Fruits',
    'Vegetables',
    'Animals',
    'Vehicles',
    'Household objects',
    'School objects',
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setScreen('student_dashboard')}
          className="touch-target px-5 py-3 rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 font-extrabold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          All Subjects
        </button>

        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">{meta.title}</h1>
          <p className="text-sm font-bold text-slate-600">
            Lesson {lessonIdx + 1} of {filteredLessons.length}
          </p>
        </div>

        {/* Learn / Play Switch */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              audioService.playTap();
              setMode('learn');
            }}
            className={`touch-target px-4 py-3 rounded-2xl font-extrabold flex items-center gap-2 border-2 cursor-pointer ${
              mode === 'learn'
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-white text-slate-800 border-slate-300'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            Learn
          </button>
          <button
            type="button"
            onClick={() => {
              audioService.playTap();
              setMode('practice');
            }}
            className={`touch-target px-4 py-3 rounded-2xl font-extrabold flex items-center gap-2 border-2 cursor-pointer ${
              mode === 'practice'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-white text-slate-800 border-slate-300'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
            Play Quiz
          </button>
        </div>
      </div>

      {/* Category Sub-filter for Everyday Objects */}
      {selectedCategory === 'objects' && (
        <div className="flex flex-wrap gap-2 justify-center">
          {objectCategories.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => {
                setObjectSubFilter(sub);
                setLessonIdx(0);
              }}
              className={`touch-target px-3.5 py-2 rounded-2xl text-sm font-bold border-2 cursor-pointer ${
                objectSubFilter === sub
                  ? 'bg-pink-600 text-white border-pink-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      )}

      {/* Quick Lesson Selector Strip (for Alphabets A-Z / Numbers 1-20 / etc.) */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {filteredLessons.map((item, idx) => {
          const isCurrent = idx === lessonIdx;
          const isDone = completedLessonIds.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                audioService.playTap();
                navigateLearnState(idx, 0);
                setMode('learn');
              }}
              className={`touch-target px-3.5 py-2 rounded-2xl font-extrabold text-sm shrink-0 border-2 flex items-center gap-1.5 cursor-pointer ${
                isCurrent
                  ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
                  : isDone
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                    : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {isDone && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span className="whitespace-nowrap">
                {selectedCategory === 'alphabets' || selectedCategory === 'numbers'
                  ? item.lesson_content.primaryLabel
                  : item.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* LEARN MODE OR PRACTICE MODE */}
      {mode === 'learn' ? (
        <div className="space-y-5">
          <MascotBanner message="Let's learn together! Tap the speaker button to hear it." compact />

          {/* Daily-Life Step-by-Step View */}
          {selectedCategory === 'daily_life' && activeStep ? (
            <div className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 shadow-md space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-cyan-100 text-cyan-900 text-xs font-extrabold uppercase">
                    Step {activeStep.stepNumber} of {dailySteps.length}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black mt-2">
                    {currentLesson.title}: {activeStep.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => speak(activeStep.audioText, true)}
                  className="touch-target px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-6 h-6" />
                  Hear Step
                </button>
              </div>

              <div className="flex flex-col items-center text-center gap-5 py-4">
                <VisualIllustration
                  visualKey={activeStep.visualKey}
                  size="xl"
                  label={activeStep.title}
                />
                <p className="text-xl sm:text-2xl font-extrabold text-slate-800 max-w-xl">
                  {activeStep.instruction}
                </p>
              </div>

              {/* Step progress dots */}
              <div className="flex items-center justify-center gap-2">
                {dailySteps.map((st, idx) => (
                  <button
                    key={st.stepNumber}
                    type="button"
                    onClick={() => {
                      navigateLearnState(lessonIdx, idx);
                      speak(st.audioText);
                    }}
                    className={`w-10 h-10 rounded-full font-extrabold border-2 cursor-pointer ${
                      idx === dailyStepIdx
                        ? 'bg-sky-600 text-white border-sky-700'
                        : 'bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                    aria-label={`Go to step ${st.stepNumber}`}
                  >
                    {st.stepNumber}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const prev = Math.max(0, dailyStepIdx - 1);
                    navigateLearnState(lessonIdx, prev);
                    speak(dailySteps[prev].audioText);
                  }}
                  disabled={dailyStepIdx === 0}
                  className="touch-target px-6 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Previous Step
                </button>

                {dailyStepIdx < dailySteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = dailyStepIdx + 1;
                      navigateLearnState(lessonIdx, next);
                      speak(dailySteps[next].audioText);
                    }}
                    className="touch-target px-6 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold flex items-center gap-2 cursor-pointer"
                  >
                    Next Step
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMode('practice')}
                    className="touch-target px-7 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-lg flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    <Gamepad2 className="w-6 h-6" />
                    Play Order Game!
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Standard Visual Lesson Card (Alphabets, Numbers, Shapes, Colours, Objects) */
            <div className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-10 shadow-md">
              <div className="flex flex-col items-center text-center space-y-6">
                {/* Large Primary Display */}
                {selectedCategory === 'alphabets' && (
                  <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10">
                    <button
                      type="button"
                      onClick={() => speak(currentLesson.audio_reference, true)}
                      className="w-40 h-40 sm:w-48 sm:h-48 rounded-3xl bg-sky-100 border-4 border-sky-400 flex items-center justify-center shadow-md hover:bg-sky-200 cursor-pointer"
                      aria-label={`Hear letter ${currentLesson.lesson_content.primaryLabel}`}
                    >
                      <span className="text-7xl sm:text-8xl font-black text-sky-800">
                        {currentLesson.lesson_content.primaryLabel}
                      </span>
                    </button>
                    <VisualIllustration
                      visualKey={currentLesson.lesson_content.visualKey}
                      size="xl"
                      label={currentLesson.lesson_content.secondaryLabel}
                    />
                  </div>
                )}

                {selectedCategory === 'numbers' && (
                  <div className="space-y-5 w-full">
                    <button
                      type="button"
                      onClick={() => speak(currentLesson.audio_reference, true)}
                      className="mx-auto w-36 h-36 rounded-3xl bg-emerald-100 border-4 border-emerald-400 flex flex-col items-center justify-center shadow-md hover:bg-emerald-200 cursor-pointer"
                      aria-label={`Hear number ${currentLesson.lesson_content.primaryLabel}`}
                    >
                      <span className="text-6xl font-black text-emerald-800">
                        {currentLesson.lesson_content.primaryLabel}
                      </span>
                      <span className="text-base font-extrabold text-emerald-900">
                        {currentLesson.lesson_content.secondaryLabel}
                      </span>
                    </button>

                    <div className="p-4 rounded-3xl bg-emerald-50 border-2 border-emerald-200 flex flex-wrap justify-center gap-2.5 max-w-2xl mx-auto">
                      {Array.from(
                        { length: currentLesson.lesson_content.numericValue || 1 },
                        (_, idx) => (
                          <VisualIllustration
                            key={idx}
                            visualKey={currentLesson.lesson_content.visualKey}
                            size="sm"
                          />
                        )
                      )}
                    </div>
                  </div>
                )}

                {(selectedCategory === 'shapes' ||
                  selectedCategory === 'colours' ||
                  selectedCategory === 'objects') && (
                  <VisualIllustration
                    visualKey={currentLesson.lesson_content.visualKey}
                    colourHex={currentLesson.lesson_content.colourHex}
                    size="xl"
                    label={currentLesson.title}
                  />
                )}

                <div className="space-y-2">
                  <h2 className="text-3xl sm:text-4xl font-black text-slate-900">
                    {currentLesson.title}
                  </h2>
                  {currentLesson.lesson_content.secondaryLabel &&
                    selectedCategory !== 'numbers' && (
                      <p className="text-lg font-extrabold text-sky-700">
                        {currentLesson.lesson_content.secondaryLabel}
                      </p>
                    )}
                  <p className="text-lg font-semibold text-slate-600 max-w-xl">
                    {currentLesson.lesson_content.oneLineExplanation || currentLesson.description}
                  </p>
                </div>

                {/* Audio + Action Buttons */}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => speak(currentLesson.audio_reference, true)}
                    className="touch-target px-6 py-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-lg flex items-center gap-2 shadow-sm cursor-pointer"
                  >
                    <Volume2 className="w-6 h-6" />
                    Hear Lesson
                  </button>

                  {currentActivity && (
                    <button
                      type="button"
                      onClick={() => setMode('practice')}
                      className="touch-target px-7 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-lg flex items-center gap-2 shadow-md cursor-pointer"
                    >
                      <Gamepad2 className="w-6 h-6" />
                      Practice Activity
                    </button>
                  )}
                </div>
              </div>

              {/* Previous / Next Lesson Controls */}
              <div className="flex items-center justify-between mt-8 pt-5 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={handlePrevLesson}
                  className="touch-target px-5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={handleNextLesson}
                  className="touch-target px-5 py-3.5 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  Next
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : currentActivity ? (
        <GameEngine
          lesson={currentLesson}
          activity={currentActivity}
          allCategoryLessons={categoryLessons}
          onCompleted={handleNextLesson}
          onRepeatLesson={() => setMode('learn')}
        />
      ) : (
        <div className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-8 text-center space-y-4">
          <p className="text-xl font-bold">Practice activity for this lesson is currently paused by your teacher.</p>
          <button
            type="button"
            onClick={handleNextLesson}
            className="touch-target px-6 py-3 rounded-2xl bg-sky-600 text-white font-bold"
          >
            Next Lesson
          </button>
        </div>
      )}
    </div>
  );
};
