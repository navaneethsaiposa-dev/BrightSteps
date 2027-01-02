import { useRef, useState } from 'react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../i18n/useLanguage';
import { audioService } from '../../services/audioService';
import { scoreFor } from '../../services/progress';
import { Activity, AdaptiveFeedback, Lesson, Reward } from '../../types/database';

export interface GameResult {
  score: number;
  rewards: Reward[];
  feedback: AdaptiveFeedback | null;
  saved: boolean;
}

/** Saves a finished game once and returns what to celebrate. */
export function useFinish() {
  const { recordAttemptAndAdapt } = useApp();
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const [result, setResult] = useState<GameResult | null>(null);
  const startedAt = useRef(Date.now());
  const busy = useRef(false);

  const finish = async (params: {
    lesson: Pick<Lesson, 'id' | 'title' | 'category'>;
    activity?: Activity | null;
    name: string;
    wrong: number;
    correct: number;
    score?: number;
    adapt?: boolean;
  }) => {
    if (busy.current) return;
    busy.current = true;
    const score = params.score ?? scoreFor(params.wrong);
    audioService.playCelebration();
    speak(t('Great job! You won a star!'));
    try {
      const res = await recordAttemptAndAdapt({
        lesson: params.lesson,
        activity: params.activity,
        activityName: params.name,
        score,
        attemptsUsed: params.wrong + 1,
        correctCount: params.correct,
        incorrectCount: params.wrong,
        timeTakenSeconds: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
        adapt: params.adapt,
      });
      setResult({ score, rewards: res.newRewards, feedback: res.adaptiveFeedback, saved: true });
    } catch {
      setResult({ score, rewards: [], feedback: null, saved: false });
    }
  };

  const reset = () => {
    busy.current = false;
    startedAt.current = Date.now();
    setResult(null);
  };

  return { result, finish, reset };
}
