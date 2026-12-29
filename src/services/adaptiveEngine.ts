import { AdaptiveFeedback, DifficultyLevel, StudentProfile } from '../types/database';

const LEVEL_ORDER: DifficultyLevel[] = ['beginner', 'intermediate', 'advanced'];

/**
 * Evaluates a student's attempt and returns the updated adaptive learning state.
 * - Does NOT penalize or assume lower ability from response time alone.
 * - Gradually levels up after 3 consecutive first-try successes.
 * - Simplifies after 2 consecutive struggles and recommends repeating the lesson gently.
 */
export function evaluateAdaptiveDifficulty(
  student: StudentProfile,
  params: {
    wasCorrectFirstTry: boolean;
    attemptsUsed: number;
    timeTakenSeconds: number;
  }
): {
  updatedStudent: StudentProfile;
  feedback: AdaptiveFeedback;
} {
  const currentLevel = student.learning_level;
  const currentIdx = LEVEL_ORDER.indexOf(currentLevel);

  if (!student.adaptive_enabled) {
    return {
      updatedStudent: { ...student },
      feedback: {
        previousLevel: currentLevel,
        newLevel: currentLevel,
        reason: 'unchanged',
        message: 'Teacher-selected learning level kept steady.',
        recommendRepeatLesson: false,
      },
    };
  }

  let consecutiveCorrect = student.consecutive_correct;
  let consecutiveIncorrect = student.consecutive_incorrect;

  if (params.wasCorrectFirstTry) {
    consecutiveCorrect += 1;
    consecutiveIncorrect = 0;
  } else if (params.attemptsUsed >= 3) {
    consecutiveIncorrect += 1;
    consecutiveCorrect = 0;
  } else {
    // Completed with 1 gentle hint: keep progress encouraging, don't punish
    consecutiveCorrect = Math.max(0, consecutiveCorrect);
  }

  // Rule 1: 3 consecutive first-try successes -> gentle step up
  if (consecutiveCorrect >= 3 && currentIdx < LEVEL_ORDER.length - 1) {
    const nextLevel = LEVEL_ORDER[currentIdx + 1];
    return {
      updatedStudent: {
        ...student,
        learning_level: nextLevel,
        consecutive_correct: 0,
        consecutive_incorrect: 0,
      },
      feedback: {
        previousLevel: currentLevel,
        newLevel: nextLevel,
        reason: 'level_up',
        message: `Amazing! You moved up to ${nextLevel} level!`,
        recommendRepeatLesson: false,
      },
    };
  }

  // Rule 2: 2 consecutive multi-attempt struggles -> gentle step down & repeat suggestion
  if (consecutiveIncorrect >= 2 && currentIdx > 0) {
    const prevLevel = LEVEL_ORDER[currentIdx - 1];
    return {
      updatedStudent: {
        ...student,
        learning_level: prevLevel,
        consecutive_correct: 0,
        consecutive_incorrect: 0,
      },
      feedback: {
        previousLevel: currentLevel,
        newLevel: prevLevel,
        reason: 'simplify',
        message: `Let us practice at ${prevLevel} level together with extra pictures!`,
        recommendRepeatLesson: true,
      },
    };
  }

  // Rule 3: Longer time taken -> extra support hint without lowering ability level
  if (params.timeTakenSeconds > 45 && !params.wasCorrectFirstTry) {
    return {
      updatedStudent: {
        ...student,
        consecutive_correct: consecutiveCorrect,
        consecutive_incorrect: consecutiveIncorrect,
      },
      feedback: {
        previousLevel: currentLevel,
        newLevel: currentLevel,
        reason: 'extra_support',
        message: 'Take all the time you need! Tap the speaker button anytime for help.',
        recommendRepeatLesson: params.attemptsUsed >= 3,
      },
    };
  }

  return {
    updatedStudent: {
      ...student,
      consecutive_correct: consecutiveCorrect,
      consecutive_incorrect: consecutiveIncorrect,
    },
    feedback: {
      previousLevel: currentLevel,
      newLevel: currentLevel,
      reason: 'unchanged',
      message: 'Keep going at your own pace!',
      recommendRepeatLesson: false,
    },
  };
}
