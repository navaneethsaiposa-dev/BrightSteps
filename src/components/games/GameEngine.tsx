import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  HelpCircle,
  Redo2,
  RotateCcw,
  Sparkles,
  Star,
  Undo2,
  Volume2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { audioService } from '../../services/audioService';
import {
  Activity,
  ActivityOption,
  AdaptiveFeedback,
  Lesson,
  Reward,
} from '../../types/database';
import { MascotBanner } from '../common/MascotBanner';
import { VisualIllustration } from '../common/VisualIllustration';

interface GameEngineProps {
  lesson: Lesson;
  activity: Activity;
  allCategoryLessons: Lesson[];
  onCompleted: () => void;
  onRepeatLesson: () => void;
}

export const GameEngine: React.FC<GameEngineProps> = ({
  lesson,
  activity,
  allCategoryLessons,
  onCompleted,
  onRepeatLesson,
}) => {
  const { speak } = useAccessibility();
  const { activeStudent, recordAttemptAndAdapt, setActivityUndoRedo } = useApp();

  const difficulty = activeStudent?.learning_level || 'beginner';

  // Adapt visible options count for beginner vs intermediate/advanced
  const adaptedOptions = useMemo(() => {
    if (activity.activity_type === 'sequence') {
      // Shuffle deterministically-ish on lesson id change
      const copy = [...activity.options];
      return copy.sort((a, b) => a.label.localeCompare(b.label));
    }
    const maxOpts = difficulty === 'beginner' ? 3 : 4;
    const correctId = Array.isArray(activity.correct_answer)
      ? activity.correct_answer[0]
      : activity.correct_answer;
    const correctOpt = activity.options.find((o) => o.id === correctId);
    const others = activity.options.filter((o) => o.id !== correctId);
    const subset = correctOpt
      ? [correctOpt, ...others.slice(0, maxOpts - 1)]
      : activity.options.slice(0, maxOpts);
    // Keep stable sorted order for options
    return subset.sort((a, b) => a.id.localeCompare(b.id));
  }, [activity, difficulty]);

  // Game states
  const [attempts, setAttempts] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [selectedWrongIds, setSelectedWrongIds] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [isSolved, setIsSolved] = useState(false);
  const [isSavingResult, setIsSavingResult] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [startTime, setStartTime] = useState(() => Date.now());
  const [adaptiveResult, setAdaptiveResult] = useState<AdaptiveFeedback | null>(null);
  const [earnedRewards, setEarnedRewards] = useState<Reward[]>([]);
  const [mascotMessage, setMascotMessage] = useState("You can do it! Take your time.");

  // Sequence state + undo/redo stacks
  const [sequenceItems, setSequenceItems] = useState<ActivityOption[]>(adaptedOptions);
  const [seqUndoStack, setSeqUndoStack] = useState<ActivityOption[][]>([]);
  const [seqRedoStack, setSeqRedoStack] = useState<ActivityOption[][]>([]);

  // Matching game state + undo/redo stacks
  const [isMatchingMode, setIsMatchingMode] = useState(false);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);
  const [matchUndoStack, setMatchUndoStack] = useState<string[][]>([]);
  const [matchRedoStack, setMatchRedoStack] = useState<string[][]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);

  // Quiz tried-choice undo/redo
  const [wrongRedoStack, setWrongRedoStack] = useState<string[]>([]);

  useEffect(() => {
    setAttempts(0);
    setIncorrectCount(0);
    setSelectedWrongIds([]);
    setWrongRedoStack([]);
    setShowHint(false);
    setIsSolved(false);
    setIsSavingResult(false);
    setSaveError('');
    setStartTime(Date.now());
    setAdaptiveResult(null);
    setEarnedRewards([]);
    setSequenceItems(adaptedOptions);
    setSeqUndoStack([]);
    setSeqRedoStack([]);
    setMatchedKeys([]);
    setMatchUndoStack([]);
    setMatchRedoStack([]);
    setSelectedLeft(null);
    setMascotMessage("You can do it! Listen and choose your answer.");
    speak(activity.audio_prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.id, lesson.id]);

  // Build 3 matching pairs for Matching Game mode
  const matchingPairs = useMemo(() => {
    const pool = [lesson, ...allCategoryLessons.filter((l) => l.id !== lesson.id)].slice(0, 3);
    const left = pool.map((l) => ({
      id: l.id,
      label: l.lesson_content.primaryLabel,
      visualKey: l.lesson_content.visualKey,
      colourHex: l.lesson_content.colourHex,
    }));
    const right = [...left].sort((a, b) => a.label.localeCompare(b.label));
    return { left, right };
  }, [lesson, allCategoryLessons]);

  const finishActivity = async (totalAttempts: number, wrongAttempts: number) => {
    if (isSavingResult || isSolved) return;
    setIsSavingResult(true);
    setSaveError('');
    audioService.playCelebration();
    const elapsedSec = Math.max(3, Math.round((Date.now() - startTime) / 1000));
    const score = Math.max(65, 100 - wrongAttempts * 15);
    setMascotMessage('Amazing work! You earned a bright star!');
    speak('Amazing work! Great job!');

    try {
      const res = await recordAttemptAndAdapt({
        lesson,
        activity,
        activityName: `${lesson.title} (${activity.activity_type.replace('_', ' ')})`,
        score,
        attemptsUsed: Math.max(1, totalAttempts),
        correctCount: 1,
        incorrectCount: wrongAttempts,
        timeTakenSeconds: elapsedSec,
      });
      setAdaptiveResult(res.adaptiveFeedback);
      setEarnedRewards(res.newRewards);
      setIsSolved(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Your result could not be saved. Please try again.';
      setSaveError(message);
      setMascotMessage('Your answer was correct, but we could not save your progress. Please try again.');
      setIsSolved(false);
    } finally {
      setIsSavingResult(false);
    }
  };

  const handleSelectOption = async (option: ActivityOption) => {
    if (isSolved || isSavingResult) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const correctId = Array.isArray(activity.correct_answer)
      ? activity.correct_answer[0]
      : activity.correct_answer;

    if (option.id === correctId) {
      audioService.playSuccess();
      await finishActivity(nextAttempts, incorrectCount);
    } else {
      const nextWrong = incorrectCount + 1;
      setIncorrectCount(nextWrong);
      setSelectedWrongIds((prev) => Array.from(new Set([...prev, option.id])));
      setWrongRedoStack([]);
      setShowHint(true);
      audioService.playEncouragement();
      const gentleMsg = `Try again! ${activity.hint_text}`;
      setMascotMessage('You can do it! Try again.');
      speak(gentleMsg);
    }
  };

  const moveSequenceItem = (index: number, direction: -1 | 1) => {
    if (isSolved) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sequenceItems.length) return;
    audioService.playTap();
    setSeqUndoStack((prev) => [...prev, sequenceItems]);
    setSeqRedoStack([]);
    const copy = [...sequenceItems];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, item);
    setSequenceItems(copy);
  };

  const handleGameUndo = useCallback(() => {
    if (isSolved) return;
    audioService.playTap();
    if (isMatchingMode) {
      if (matchUndoStack.length === 0) return;
      const prev = matchUndoStack[matchUndoStack.length - 1];
      setMatchRedoStack((r) => [...r, matchedKeys]);
      setMatchUndoStack((u) => u.slice(0, -1));
      setMatchedKeys(prev);
      setSelectedLeft(null);
      return;
    }
    if (activity.activity_type === 'sequence') {
      if (seqUndoStack.length === 0) return;
      const prev = seqUndoStack[seqUndoStack.length - 1];
      setSeqRedoStack((r) => [...r, sequenceItems]);
      setSeqUndoStack((u) => u.slice(0, -1));
      setSequenceItems(prev);
      return;
    }
    if (selectedWrongIds.length > 0) {
      const removed = selectedWrongIds[selectedWrongIds.length - 1];
      setSelectedWrongIds((prev) => prev.slice(0, -1));
      setWrongRedoStack((r) => [...r, removed]);
    }
  }, [
    isSolved,
    isMatchingMode,
    matchUndoStack,
    matchedKeys,
    activity.activity_type,
    seqUndoStack,
    sequenceItems,
    selectedWrongIds,
  ]);

  const handleGameRedo = useCallback(() => {
    if (isSolved) return;
    audioService.playTap();
    if (isMatchingMode) {
      if (matchRedoStack.length === 0) return;
      const next = matchRedoStack[matchRedoStack.length - 1];
      setMatchUndoStack((u) => [...u, matchedKeys]);
      setMatchRedoStack((r) => r.slice(0, -1));
      setMatchedKeys(next);
      return;
    }
    if (activity.activity_type === 'sequence') {
      if (seqRedoStack.length === 0) return;
      const next = seqRedoStack[seqRedoStack.length - 1];
      setSeqUndoStack((u) => [...u, sequenceItems]);
      setSeqRedoStack((r) => r.slice(0, -1));
      setSequenceItems(next);
      return;
    }
    if (wrongRedoStack.length > 0) {
      const restored = wrongRedoStack[wrongRedoStack.length - 1];
      setWrongRedoStack((r) => r.slice(0, -1));
      setSelectedWrongIds((prev) => [...prev, restored]);
    }
  }, [
    isSolved,
    isMatchingMode,
    matchRedoStack,
    matchedKeys,
    activity.activity_type,
    seqRedoStack,
    sequenceItems,
    wrongRedoStack,
  ]);

  const gameCanUndo =
    !isSolved &&
    (isMatchingMode
      ? matchUndoStack.length > 0
      : activity.activity_type === 'sequence'
        ? seqUndoStack.length > 0
        : selectedWrongIds.length > 0);

  const gameCanRedo =
    !isSolved &&
    (isMatchingMode
      ? matchRedoStack.length > 0
      : activity.activity_type === 'sequence'
        ? seqRedoStack.length > 0
        : wrongRedoStack.length > 0);

  useEffect(() => {
    setActivityUndoRedo({
      canUndo: gameCanUndo,
      canRedo: gameCanRedo,
      undo: handleGameUndo,
      redo: handleGameRedo,
      undoLabel: 'Undo last move',
      redoLabel: 'Redo move',
    });
    return () => setActivityUndoRedo(null);
  }, [gameCanUndo, gameCanRedo, handleGameUndo, handleGameRedo, setActivityUndoRedo]);

  const handleCheckSequence = async () => {
    if (isSolved || isSavingResult) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const expectedOrder = Array.isArray(activity.correct_answer)
      ? activity.correct_answer
      : [activity.correct_answer];
    const currentOrder = sequenceItems.map((i) => i.id);
    const allMatch = expectedOrder.every((id, idx) => currentOrder[idx] === id);

    if (allMatch) {
      audioService.playSuccess();
      await finishActivity(nextAttempts, incorrectCount);
    } else {
      const nextWrong = incorrectCount + 1;
      setIncorrectCount(nextWrong);
      setShowHint(true);
      audioService.playEncouragement();
      setMascotMessage('Almost there! Let us check which step comes first.');
      speak(`Try again! ${activity.hint_text}`);
    }
  };

  const handleMatchingPairTap = async (side: 'left' | 'right', id: string) => {
    if (isSolved || isSavingResult || matchedKeys.includes(id)) return;
    audioService.playTap();
    if (side === 'left') {
      setSelectedLeft(id);
      return;
    }
    if (!selectedLeft) {
      setMascotMessage('First tap a picture on the left, then its match on the right!');
      return;
    }
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (selectedLeft === id) {
      setMatchUndoStack((u) => [...u, matchedKeys]);
      setMatchRedoStack([]);
      const updatedMatched = [...matchedKeys, id];
      setMatchedKeys(updatedMatched);
      setSelectedLeft(null);
      audioService.playSuccess();
      setMascotMessage('Great job! You found a match!');
      if (updatedMatched.length === matchingPairs.left.length) {
        await finishActivity(nextAttempts, incorrectCount);
      }
    } else {
      setSelectedLeft(null);
      const nextWrong = incorrectCount + 1;
      setIncorrectCount(nextWrong);
      setShowHint(true);
      audioService.playEncouragement();
      setMascotMessage('Try again! Look closely at the picture and word.');
      speak('Try again! You can do it!');
    }
  };

  const countingTotal = lesson.lesson_content.numericValue || 0;

  return (
    <div className="space-y-5">
      <MascotBanner
        message={mascotMessage}
        mood={isSolved ? 'celebrating' : showHint ? 'gentle' : 'happy'}
        compact
      />

      {/* Mode toggle between Primary Game and Matching Game for applicable categories */}
      {activity.activity_type !== 'sequence' && allCategoryLessons.length >= 3 && !isSolved && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-100 text-sky-900 text-sm font-bold">
            Level: <span className="capitalize">{difficulty}</span>
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsMatchingMode(false)}
              className={`touch-target px-4 py-2 rounded-2xl font-bold text-sm border-2 cursor-pointer ${
                !isMatchingMode
                  ? 'bg-sky-600 text-white border-sky-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Quiz Activity
            </button>
            <button
              type="button"
              onClick={() => {
                setIsMatchingMode(true);
                setMatchedKeys([]);
                setSelectedLeft(null);
                speak('Match each picture on the left to its name on the right.');
              }}
              className={`touch-target px-4 py-2 rounded-2xl font-bold text-sm border-2 cursor-pointer ${
                isMatchingMode
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Matching Game
            </button>
          </div>
        </div>
      )}

      {saveError && (
        <div role="alert" className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-rose-900 space-y-1">
          <p className="font-extrabold">Progress was not saved</p>
          <p className="text-sm">{saveError}</p>
          <p className="text-sm font-semibold">Please try the answer again. Your progress will only be marked complete after it is saved.</p>
        </div>
      )}
      {isSavingResult && (
        <div role="status" className="rounded-2xl border border-sky-200 bg-sky-50 p-3 text-sky-900 text-sm font-bold">
          Saving your result…
        </div>
      )}

      {/* Main Activity Card */}
      <div className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-8 shadow-md">
        {!isSolved ? (
          <>
            {/* Activity Undo / Redo Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 mb-4 pb-3 border-b border-slate-100">
              <button
                type="button"
                onClick={handleGameUndo}
                disabled={!gameCanUndo}
                className="touch-target px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Undo2 className="w-4 h-4" />
                Undo
              </button>
              <button
                type="button"
                onClick={handleGameRedo}
                disabled={!gameCanRedo}
                className="touch-target px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                <Redo2 className="w-4 h-4" />
                Redo
              </button>
            </div>
            {isMatchingMode ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-xl sm:text-2xl font-extrabold">
                    Match the Pictures!
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      speak('Tap a picture on the left, then tap its matching name on the right.', true)
                    }
                    className="touch-target px-4 py-2.5 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                    Hear
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div className="space-y-3">
                    <p className="text-sm font-bold text-slate-600 uppercase">1. Tap Picture</p>
                    {matchingPairs.left.map((item) => {
                      const matched = matchedKeys.includes(item.id);
                      const active = selectedLeft === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={matched}
                          onClick={() => handleMatchingPairTap('left', item.id)}
                          className={`w-full student-card-btn p-4 rounded-2xl border-3 flex items-center justify-center gap-3 cursor-pointer ${
                            matched
                              ? 'bg-emerald-50 border-emerald-400 opacity-75'
                              : active
                                ? 'bg-amber-50 border-amber-500 ring-4 ring-amber-200'
                                : 'bg-slate-50 border-slate-200 hover:border-sky-400'
                          }`}
                        >
                          <VisualIllustration
                            visualKey={item.visualKey}
                            colourHex={item.colourHex}
                            size="md"
                          />
                          {matched && <CheckCircle2 className="w-7 h-7 text-emerald-600" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-bold text-slate-600 uppercase">2. Tap Match</p>
                    {matchingPairs.right.map((item) => {
                      const matched = matchedKeys.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={matched}
                          onClick={() => handleMatchingPairTap('right', item.id)}
                          className={`w-full student-card-btn p-5 rounded-2xl border-3 text-xl sm:text-2xl font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                            matched
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                              : 'bg-white border-slate-300 hover:border-sky-500 text-slate-900'
                          }`}
                        >
                          {matched && <CheckCircle2 className="w-6 h-6 text-emerald-600" />}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : activity.activity_type === 'sequence' ? (
              /* SEQUENCE GAME */
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl sm:text-2xl font-extrabold">{activity.question}</h3>
                  <button
                    type="button"
                    onClick={() => speak(activity.audio_prompt, true)}
                    className="touch-target px-4 py-2.5 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                    Hear
                  </button>
                </div>

                <p className="text-sm sm:text-base text-slate-600 font-semibold">
                  Use the Up and Down buttons to put Step 1 at the top!
                </p>

                <div className="space-y-3">
                  {sequenceItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3.5 sm:p-4 rounded-2xl border-2 border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-sky-600 text-white font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        {item.visualKey && (
                          <VisualIllustration visualKey={item.visualKey} size="sm" />
                        )}
                        <span className="font-extrabold text-base sm:text-lg truncate">
                          {item.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveSequenceItem(idx, -1)}
                          disabled={idx === 0}
                          className="touch-target p-2.5 rounded-xl bg-white border-2 border-slate-300 disabled:opacity-40 hover:bg-sky-50 cursor-pointer"
                          aria-label={`Move ${item.label} up`}
                        >
                          <ArrowUp className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSequenceItem(idx, 1)}
                          disabled={idx === sequenceItems.length - 1}
                          className="touch-target p-2.5 rounded-xl bg-white border-2 border-slate-300 disabled:opacity-40 hover:bg-sky-50 cursor-pointer"
                          aria-label={`Move ${item.label} down`}
                        >
                          <ArrowDown className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleCheckSequence}
                  className="w-full touch-target py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xl flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  Check My Order
                </button>
              </div>
            ) : (
              /* MULTIPLE CHOICE / COUNTING / IDENTIFY OBJECT */
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900">
                    {activity.question}
                  </h3>
                  <button
                    type="button"
                    onClick={() => speak(activity.audio_prompt, true)}
                    className="touch-target px-4 py-2.5 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold flex items-center gap-2 cursor-pointer"
                    aria-label="Hear the question again"
                  >
                    <Volume2 className="w-5 h-5" />
                    Hear Question
                  </button>
                </div>

                {/* Visual Stimulus Area */}
                {activity.activity_type === 'counting' ? (
                  <div className="p-5 rounded-3xl bg-sky-50 border-2 border-sky-200 flex flex-wrap items-center justify-center gap-3">
                    {Array.from({ length: countingTotal }, (_, i) => (
                      <VisualIllustration
                        key={i}
                        visualKey={lesson.lesson_content.visualKey}
                        size="sm"
                      />
                    ))}
                  </div>
                ) : lesson.category === 'alphabets' || lesson.category === 'objects' ? (
                  <div className="flex justify-center py-2">
                    <VisualIllustration
                      visualKey={lesson.lesson_content.visualKey}
                      size="xl"
                      label={lesson.title}
                    />
                  </div>
                ) : null}

                {/* Answer Options */}
                <div
                  className={`grid gap-4 ${
                    adaptedOptions.length <= 3
                      ? 'grid-cols-1 sm:grid-cols-3'
                      : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {adaptedOptions.map((opt) => {
                    const wasTriedWrong = selectedWrongIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectOption(opt)}
                        className={`student-card-btn p-5 rounded-3xl border-3 flex flex-col items-center justify-center gap-3 shadow-sm cursor-pointer ${
                          wasTriedWrong
                            ? 'bg-amber-50 border-amber-300 opacity-70'
                            : 'bg-white border-slate-200 hover:border-sky-500 hover:bg-sky-50/50'
                        }`}
                        aria-label={`Choose ${opt.label}`}
                      >
                        {(lesson.category === 'shapes' || lesson.category === 'colours') &&
                        opt.visualKey ? (
                          <VisualIllustration
                            visualKey={opt.visualKey}
                            colourHex={opt.colourHex}
                            size="md"
                            label={opt.label}
                          />
                        ) : null}
                        <span className="text-2xl sm:text-3xl font-black text-slate-900">
                          {opt.label}
                        </span>
                        {wasTriedWrong && (
                          <span className="text-xs font-bold text-amber-800 flex items-center gap-1">
                            <HelpCircle className="w-4 h-4" /> Try another
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Gentle Visual Hint Box (never punitive) */}
            {showHint && (
              <div
                className="mt-5 p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex items-start gap-3"
                role="status"
              >
                <HelpCircle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-amber-950">Gentle Hint</p>
                  <p className="text-amber-900 font-semibold">{activity.hint_text}</p>
                </div>
              </div>
            )}
          </>
        ) : (
          /* CELEBRATION & POSITIVE REINFORCEMENT SCREEN */
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center py-4 space-y-5"
          >
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-amber-100 border-4 border-amber-400 shadow-md">
              <Star className="w-14 h-14 text-amber-500 fill-amber-400" />
            </div>

            <div>
              <h3 className="text-2xl sm:text-4xl font-black text-emerald-700">
                Great Job!
              </h3>
              <p className="text-lg font-bold text-slate-700 mt-1">
                You completed <span className="text-sky-700">{lesson.title}</span>!
              </p>
            </div>

            {earnedRewards.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2.5">
                {earnedRewards.map((rew) => (
                  <span
                    key={rew.id}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-yellow-100 border-2 border-amber-300 text-amber-950 font-extrabold text-sm"
                  >
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    {rew.reward_name}
                  </span>
                ))}
              </div>
            )}

            {adaptiveResult && adaptiveResult.reason !== 'unchanged' && (
              <div className="max-w-md mx-auto p-4 rounded-2xl bg-sky-50 border-2 border-sky-300 text-sky-950 font-bold text-sm">
                {adaptiveResult.message}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {adaptiveResult?.recommendRepeatLesson && (
                <button
                  type="button"
                  onClick={onRepeatLesson}
                  className="touch-target px-6 py-4 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-lg flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                  Review Lesson Again
                </button>
              )}

              <button
                type="button"
                onClick={onCompleted}
                className="touch-target px-8 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xl flex items-center gap-2 shadow-md cursor-pointer"
              >
                Next Activity
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};
