import React, { useEffect, useMemo, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { localizeActivity } from '../../i18n';
import { useLanguage } from '../../i18n/useLanguage';
import { audioService } from '../../services/audioService';
import { shuffled } from '../../services/progress';
import { Activity, ActivityOption, DifficultyLevel, Lesson } from '../../types/database';
import { MascotBanner } from '../common/MascotBanner';
import { Picture, VisualIllustration } from '../common/VisualIllustration';
import { Celebration } from './Celebration';
import { useFinish } from './useFinish';

interface GameProps {
  onWrong: () => void;
  onSolved: (correct: number) => void;
}

const HearButton: React.FC<{ text: string }> = ({ text }) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={() => speak(text, true)}
      aria-label={t('Hear the question')}
      className="touch-target w-14 h-14 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center shrink-0 cursor-pointer"
    >
      <Volume2 className="w-7 h-7" />
    </button>
  );
};

// ------------------------------------------------------------------ choose the answer

const ChooseGame: React.FC<GameProps & { lesson: Lesson; activity: Activity; level: DifficultyLevel }> = ({
  lesson,
  activity,
  level,
  onWrong,
  onSolved,
}) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const [tried, setTried] = useState<string[]>([]);
  const correctId = String(activity.correct_answer);
  const isPictureAnswer = lesson.category === 'shapes' || lesson.category === 'colours';

  const options = useMemo(() => {
    const right = activity.options.filter((o) => o.id === correctId);
    const wrong = shuffled(activity.options.filter((o) => o.id !== correctId), activity.id);
    return shuffled([...right, ...wrong.slice(0, level === 'beginner' ? 2 : 3)], `${activity.id}-order`);
  }, [activity, correctId, level]);

  const prompt = isPictureAnswer
    ? activity.audio_prompt
    : `${activity.audio_prompt} ${t('Is it {options}?', { options: options.map((o) => o.label).join(t(', or ')) })}`;

  useEffect(() => {
    speak(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.id]);

  const choose = (option: ActivityOption) => {
    if (option.id === correctId) {
      audioService.playSuccess();
      onSolved(1);
      return;
    }
    audioService.playEncouragement();
    setTried((t) => [...t, option.id]);
    onWrong();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold">{activity.question}</h2>
        <HearButton text={prompt} />
      </div>

      {activity.activity_type === 'counting' && (
        <div className="rounded-3xl bg-slate-50 p-5 flex flex-wrap justify-center gap-3">
          {Array.from({ length: lesson.lesson_content.numericValue || 0 }, (_, i) => (
            <Picture key={i} name={lesson.lesson_content.visualKey} className="w-12 h-12 sm:w-14 sm:h-14" />
          ))}
        </div>
      )}
      {(lesson.category === 'alphabets' || activity.activity_type === 'identify_object') && (
        <div className="flex justify-center">
          <VisualIllustration
            visualKey={lesson.lesson_content.visualKey}
            colourHex={lesson.lesson_content.colourHex}
            size="xl"
          />
        </div>
      )}

      <div className={`grid gap-4 ${options.length === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
        {options.map((o) => {
          const wrong = tried.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              disabled={wrong}
              onClick={() => choose(o)}
              className="btn-step btn-plain p-5 min-h-24 flex flex-col items-center justify-center gap-3 text-2xl sm:text-3xl"
            >
              {isPictureAnswer && o.visualKey && (
                <VisualIllustration visualKey={o.visualKey} colourHex={o.colourHex} size="lg" />
              )}
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ tap the steps in order

const OrderGame: React.FC<GameProps & { activity: Activity }> = ({ activity, onWrong, onSolved }) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const [placed, setPlaced] = useState<string[]>([]);
  const order = Array.isArray(activity.correct_answer) ? activity.correct_answer : [activity.correct_answer];
  const cards = useMemo(() => {
    const mixed = shuffled(activity.options, activity.id);
    // Never start already solved
    return mixed.every((o, i) => o.id === order[i]) ? [...mixed].reverse() : mixed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity]);
  const question = placed.length === 0 ? t('What do you do first?') : t('What do you do next?');

  useEffect(() => {
    speak(placed.length === 0 ? `${activity.audio_prompt} ${question}` : question);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.id, placed.length]);

  const tap = (option: ActivityOption) => {
    if (option.id !== order[placed.length]) {
      audioService.playEncouragement();
      onWrong();
      return;
    }
    audioService.playSuccess();
    const next = [...placed, option.id];
    if (next.length === order.length) onSolved(order.length);
    else setPlaced(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold">{question}</h2>
        <HearButton text={question} />
      </div>
      {placed.length > 0 && (
        <ol className="flex flex-wrap gap-3">
          {placed.map((id, i) => {
            const o = activity.options.find((x) => x.id === id)!;
            return (
              <li key={id} className="rounded-2xl bg-emerald-100 text-emerald-950 px-4 py-2 flex items-center gap-2 font-bold">
                <span className="font-extrabold text-xl">{i + 1}</span>
                <Picture name={o.visualKey || ''} className="w-8 h-8" />
                {o.label}
              </li>
            );
          })}
        </ol>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {cards
          .filter((o) => !placed.includes(o.id))
          .map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => tap(o)}
              className="btn-step btn-plain p-4 flex flex-col items-center gap-2 text-lg sm:text-xl leading-tight"
            >
              <VisualIllustration visualKey={o.visualKey || ''} size="lg" />
              {o.label}
            </button>
          ))}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ match picture to name

export function pickPairs(lesson: Lesson, pool: Lesson[]): Lesson[] {
  const chosen = [lesson];
  for (const l of shuffled(pool, lesson.id)) {
    const clash = chosen.some(
      (c) =>
        c.id === l.id ||
        c.lesson_content.primaryLabel === l.lesson_content.primaryLabel ||
        (l.category !== 'numbers' && c.lesson_content.visualKey === l.lesson_content.visualKey)
    );
    const tooMany = l.category === 'numbers' && (l.lesson_content.numericValue || 0) > 10;
    if (!clash && !tooMany) chosen.push(l);
    if (chosen.length === 3) break;
  }
  return shuffled(chosen, `${lesson.id}-left`);
}

const MatchGame: React.FC<GameProps & { lesson: Lesson; pool: Lesson[] }> = ({
  lesson,
  pool,
  onWrong,
  onSolved,
}) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const { tl } = useLanguage();
  const [picked, setPicked] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const left = useMemo(() => pickPairs(lesson, pool), [lesson, pool]);
  const right = useMemo(() => {
    const mixed = shuffled(left, `${lesson.id}-right`);
    return mixed.every((l, i) => l.id === left[i].id) ? [...mixed.slice(1), mixed[0]] : mixed;
  }, [left, lesson.id]);
  const prompt = t('Tap a picture. Then tap its name.');

  useEffect(() => {
    speak(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tapName = (l: Lesson) => {
    if (!picked) {
      speak(t('First, tap a picture.'), true);
      return;
    }
    if (picked !== l.id) {
      audioService.playEncouragement();
      setPicked(null);
      onWrong();
      return;
    }
    audioService.playSuccess();
    const next = [...matched, l.id];
    setPicked(null);
    setMatched(next);
    if (next.length === left.length) onSolved(left.length);
  };

  const state = (id: string) =>
    matched.includes(id)
      ? '!bg-emerald-100 !text-emerald-950'
      : picked === id
        ? '!bg-amber-100 outline-4 outline-amber-500'
        : '';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold">{t('Find the pairs')}</h2>
        <HearButton text={prompt} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:gap-8">
        <div className="space-y-4">
          {left.map((l) => (
            <button
              key={l.id}
              type="button"
              disabled={matched.includes(l.id)}
              aria-pressed={picked === l.id}
              aria-label={t('Picture {n}', { n: left.indexOf(l) + 1 })}
              onClick={() => {
                audioService.playTap();
                setPicked(l.id);
              }}
              className={`btn-step btn-plain w-full h-28 sm:h-32 p-3 flex items-center justify-center !opacity-100 ${state(l.id)}`}
            >
              {l.category === 'numbers' ? (
                <span className="flex flex-wrap justify-center gap-1 max-w-52">
                  {Array.from({ length: l.lesson_content.numericValue || 1 }, (_, i) => (
                    <Picture key={i} name={l.lesson_content.visualKey} className="w-6 h-6 sm:w-8 sm:h-8" />
                  ))}
                </span>
              ) : (
                <VisualIllustration visualKey={l.lesson_content.visualKey} colourHex={l.lesson_content.colourHex} size="tile" />
              )}
            </button>
          ))}
        </div>
        <div className="space-y-4">
          {right.map((l) => (
            <button
              key={l.id}
              type="button"
              disabled={matched.includes(l.id)}
              onClick={() => tapName(l)}
              className={`btn-step btn-plain w-full h-28 sm:h-32 p-3 flex items-center justify-center gap-2 text-2xl sm:text-4xl leading-tight !opacity-100 ${state(l.id)}`}
            >
              {matched.includes(l.id) && <Check className="w-7 h-7" aria-hidden="true" />}
              {tl(l).lesson_content.primaryLabel}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ the game around them

export const LessonGame: React.FC<{
  lesson: Lesson;
  activity: Activity;
  pool: Lesson[];
  level: DifficultyLevel;
  mode: 'quiz' | 'match';
  onNext: () => void;
}> = ({ lesson, activity: source, pool, level, mode, onNext }) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const { lang } = useLanguage();
  const { result, finish, reset } = useFinish();
  const [wrong, setWrong] = useState(0);
  const [round, setRound] = useState(0);
  // Results are saved with the English names, so every report reads the same
  const activity = useMemo(() => localizeActivity(source, lesson, pool, lang), [source, lesson, pool, lang]);
  const isOrder = activity.activity_type === 'sequence';

  const hint = mode === 'match' ? t('Look closely. Try another one.') : activity.hint_text;

  const props: GameProps = {
    onWrong: () => {
      setWrong((n) => n + 1);
      speak(t('Good try. {hint}', { hint }));
    },
    onSolved: (correct) =>
      finish({
        lesson,
        activity: mode === 'match' ? null : source,
        name: mode === 'match' ? `${lesson.title}: matching` : lesson.title,
        wrong,
        correct,
      }),
  };

  if (result) {
    return (
      <Celebration
        result={result}
        nextLabel={t('Next step')}
        onNext={onNext}
        onAgain={() => {
          reset();
          setWrong(0);
          setRound((r) => r + 1);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      {wrong > 0 && <MascotBanner message={t('Good try! {hint}', { hint })} mood="gentle" />}
      <div className="panel p-5 sm:p-8" key={round}>
        {mode === 'match' ? (
          <MatchGame lesson={lesson} pool={pool} {...props} />
        ) : isOrder ? (
          <OrderGame activity={activity} {...props} />
        ) : (
          <ChooseGame lesson={lesson} activity={activity} level={level} {...props} />
        )}
      </div>
    </div>
  );
};
