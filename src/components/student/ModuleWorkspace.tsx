import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Volume2 } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { buildCustomActivity, MODULE_METADATA } from '../../data/seedLessons';
import { useLanguage } from '../../i18n/useLanguage';
import { audioService } from '../../services/audioService';
import { completedLessonIds, isSubjectOpen } from '../../services/progress';
import { Lesson } from '../../types/database';
import { Sunny } from '../common/Sunny';
import { FocusFrame, Picture, VisualIllustration } from '../common/VisualIllustration';
import { PHOTOS, REAL_EXAMPLE } from '../../data/photos';
import { LessonGame, pickPairs } from '../games/LessonGame';

type Mode = 'learn' | 'quiz' | 'match';

/** The subject as a path of stepping stones: done stones are filled in, Sunny marks this one. */
const StepPath: React.FC<{
  lessons: Lesson[];
  index: number;
  done: Set<string>;
  colour: string;
  onPick: (i: number) => void;
}> = ({ lessons, index, done, colour, onPick }) => {
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Scroll only the path, never the page
    const el = current.current;
    if (el && box.current) {
      box.current.scrollTo({ left: el.offsetLeft - box.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
    }
  }, [index, lessons]);

  return (
    <div ref={box} className="relative overflow-x-auto [scrollbar-width:thin] pt-11 pb-5 -mx-4 px-4">
      <ol className="flex w-max mx-auto">
        {lessons.map((l, i) => {
          const isDone = done.has(l.id);
          const isNow = i === index;
          const short =
            (l.category === 'alphabets' || l.category === 'numbers') && l.lesson_content.primaryLabel.length <= 2;
          return (
            <li key={l.id} className="flex items-center" style={{ transform: `translateY(${Math.sin(i * 1.1) * 9}px)` }}>
              {i > 0 && (
                <span
                  className="w-4 sm:w-6 h-1.5 rounded-full"
                  style={{ backgroundColor: done.has(lessons[i - 1].id) ? colour : 'var(--color-slate-300)' }}
                />
              )}
              <button
                type="button"
                ref={isNow ? current : undefined}
                onClick={() => onPick(i)}
                aria-current={isNow ? 'step' : undefined}
                aria-label={isDone ? t('{title}, done', { title: l.title }) : l.title}
                title={l.title}
                style={
                  isDone
                    ? { backgroundColor: colour, borderColor: colour, color: '#fff' }
                    : isNow
                      ? { borderColor: colour }
                      : undefined
                }
                className={`relative w-14 h-14 rounded-full border-4 font-extrabold text-xl flex items-center justify-center cursor-pointer ${
                  isDone ? '' : 'bg-white text-slate-800 border-slate-300'
                }`}
              >
                {isNow && <Sunny className="absolute -top-11 w-11 h-11" />}
                {short ? (
                  l.lesson_content.primaryLabel
                ) : l.lesson_content.colourHex ? (
                  <span
                    className="w-8 h-8 rounded-full border-2 border-slate-500"
                    style={{ backgroundColor: l.lesson_content.colourHex }}
                  />
                ) : ['circle', 'square', 'rectangle', 'triangle', 'star', 'oval'].includes(l.lesson_content.visualKey) ? (
                  <span className="scale-[.6]">
                    <VisualIllustration visualKey={l.lesson_content.visualKey} size="sm" />
                  </span>
                ) : (
                  <Picture name={l.lesson_content.visualKey} className="w-8 h-8" />
                )}
                {isDone && !short && (
                  <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-700 text-white flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export const ModuleWorkspace: React.FC = () => {
  const { selectedCategory, startLessonId, setStartLessonId, setScreen, lessons, activities, records, activeStudent } =
    useApp();
  const { speak } = useAccessibility();
  const { lang, t, tl } = useLanguage();
  const meta = MODULE_METADATA[selectedCategory];

  const subjectLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.category === selectedCategory && l.is_enabled)
        .sort((a, b) => a.order_index - b.order_index),
    [lessons, selectedCategory]
  );
  const done = useMemo(
    () => completedLessonIds(records.filter((r) => r.student_id === activeStudent?.id)),
    [records, activeStudent]
  );
  const [group, setGroup] = useState('All');
  const shown = useMemo(
    () => (group === 'All' ? subjectLessons : subjectLessons.filter((l) => l.sub_category === group)),
    [group, subjectLessons]
  );
  const groups = useMemo(
    () => (selectedCategory === 'objects' ? ['All', ...new Set(subjectLessons.map((l) => l.sub_category || 'More'))] : []),
    [selectedCategory, subjectLessons]
  );

  const [index, setIndex] = useState(() => {
    const wanted = subjectLessons.findIndex((l) => l.id === startLessonId);
    return Math.max(0, wanted >= 0 ? wanted : subjectLessons.findIndex((l) => !done.has(l.id)));
  });
  const [mode, setMode] = useState<Mode>('learn');
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStartLessonId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // `source` is the saved lesson, used for games and results. `lesson` is what the child reads.
  const source = shown[Math.min(index, shown.length - 1)] as Lesson | undefined;
  const lesson = source && tl(source);
  const shownNames = useMemo(() => shown.map(tl), [shown, tl]);
  const steps = lesson?.lesson_content.steps || [];
  const level = activeStudent?.learning_level || 'beginner';

  const activity = useMemo(() => {
    if (!source) return null;
    const own = activities.filter((a) => a.lesson_id === source.id);
    if (own.length === 0) return buildCustomActivity(source, lessons);
    const enabled = own.filter((a) => a.is_enabled);
    return (level === 'advanced' ? enabled[enabled.length - 1] : enabled[0]) || null;
  }, [activities, source, lessons, level]);

  const canMatch = Boolean(
    source && activity && selectedCategory !== 'daily_life' && pickPairs(source, subjectLessons).length === 3
  );

  useEffect(() => {
    if (!lesson || mode !== 'learn' || !activeStudent || !isSubjectOpen(activeStudent, selectedCategory)) return;
    speak(steps.length > 0 ? steps[step]?.audioText || lesson.audio_reference : lesson.audio_reference);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, mode, step, lang]);

  const go = (i: number) => {
    audioService.playTap();
    setIndex(i);
    setStep(0);
    setMode('learn');
  };

  const back = (
    <button
      type="button"
      onClick={() => setScreen('student_dashboard')}
      className="touch-target pr-4 font-bold text-sky-700 hover:underline flex items-center gap-2 cursor-pointer"
    >
      <ArrowLeft className="w-5 h-5" aria-hidden="true" />
      {t('All subjects')}
    </button>
  );

  // The home page and the address bar can open any subject, so check here too
  if (!activeStudent || !isSubjectOpen(activeStudent, selectedCategory)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-5">
        <Sunny className="w-28 h-28 mx-auto" />
        <p className="text-2xl font-extrabold">
          {activeStudent ? t('Your teacher paused this subject. Let’s pick another one!') : t('Let’s find your picture first.')}
        </p>
        <button
          type="button"
          onClick={() => setScreen(activeStudent ? 'student_dashboard' : 'student_select')}
          className="btn-step px-8 text-xl"
        >
          {activeStudent ? t('All subjects') : t('Choose who is learning')}
        </button>
      </div>
    );
  }

  if (!source || !lesson) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-5">
        <p className="text-2xl font-extrabold">{t('There are no lessons here right now.')}</p>
        <div className="flex justify-center">{back}</div>
      </div>
    );
  }

  const content = lesson.lesson_content;
  const inSteps = steps.length > 0;
  const lastStep = !inSteps || step === steps.length - 1;
  const heading = inSteps ? steps[step].title : lesson.title;
  const text = inSteps ? steps[step].instruction : content.oneLineExplanation || lesson.description;
  const audio = inSteps ? steps[step].audioText : lesson.audio_reference;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {back}
        <h1 className="text-xl sm:text-3xl font-extrabold">{t(meta.title)}</h1>
      </div>

      {groups.length > 2 && (
        <div className="flex gap-2 overflow-x-auto py-1">
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={group === g}
              onClick={() => {
                setGroup(g);
                go(0);
              }}
              className={`touch-target shrink-0 px-4 rounded-full font-bold cursor-pointer ${
                group === g ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 border border-slate-300'
              }`}
            >
              {t(g)}
            </button>
          ))}
        </div>
      )}

      <StepPath lessons={shownNames} index={Math.min(index, shown.length - 1)} done={done} colour={meta.accentColor} onPick={go} />

      {mode !== 'learn' && activity ? (
        <LessonGame
          key={`${lesson.id}-${mode}`}
          lesson={source}
          activity={activity}
          pool={subjectLessons}
          level={level}
          mode={mode}
          onNext={() => go((index + 1) % shown.length)}
        />
      ) : (
        <article className="panel overflow-hidden">
          <div
            className="beam !rounded-b-none px-4 py-5 sm:py-10 flex flex-wrap items-center justify-center gap-3 sm:gap-10"
            style={{ '--c': meta.accentColor } as React.CSSProperties}
          >
            {selectedCategory === 'alphabets' && content.primaryLabel.length <= 2 && (
              <span className="font-extrabold text-[5rem] sm:text-[11rem] leading-none sm:pt-6">
                {content.primaryLabel}
                <span className="text-[.75em]">{content.primaryLabel.toLowerCase()}</span>
              </span>
            )}
            {selectedCategory === 'numbers' && content.numericValue ? (
              <>
                <span className="font-extrabold text-[5rem] sm:text-[11rem] leading-none sm:pt-6">
                  {content.primaryLabel}
                </span>
                <span className="rounded-3xl p-4 flex flex-wrap justify-center gap-2 max-w-md" style={{ backgroundColor: 'rgb(255 255 255 / .16)' }}>
                  {Array.from({ length: content.numericValue }, (_, i) => (
                    <Picture
                      key={i}
                      name={content.visualKey}
                      className={
                        content.numericValue! <= 4
                          ? 'w-24 h-24 sm:w-36 sm:h-36'
                          : content.numericValue! <= 10
                            ? 'w-14 h-14 sm:w-[4.5rem] sm:h-[4.5rem]'
                            : 'w-10 h-10 sm:w-14 sm:h-14'
                      }
                    />
                  ))}
                </span>
              </>
            ) : (
              <>
                <FocusFrame>
                  <VisualIllustration
                    visualKey={inSteps ? steps[step].visualKey : content.visualKey}
                    colourHex={inSteps ? undefined : content.colourHex}
                    size="stage"
                  />
                </FocusFrame>
                {/* A shape or colour next to a real thing that has it */}
                {PHOTOS.has(REAL_EXAMPLE[content.visualKey]) && ['shapes', 'colours'].includes(selectedCategory) && (
                  <FocusFrame>
                    <VisualIllustration visualKey={REAL_EXAMPLE[content.visualKey]} size="stage" />
                  </FocusFrame>
                )}
              </>
            )}
          </div>

          <div className="p-5 sm:p-8 space-y-6 text-center">
            {inSteps && (
              <div className="flex justify-center gap-2" role="img" aria-label={t('Step {n} of {total}', { n: step + 1, total: steps.length })}>
                {steps.map((st, i) => (
                  <span
                    key={st.stepNumber}
                    className="h-3 w-10 rounded-full"
                    style={{ backgroundColor: i <= step ? meta.accentColor : 'var(--color-slate-200)' }}
                  />
                ))}
              </div>
            )}
            <div className="space-y-2">
              {inSteps && <p className="text-lg text-slate-600">{lesson.title}</p>}
              <h2 className="text-3xl sm:text-5xl font-extrabold">{heading}</h2>
              <p className="text-xl text-slate-700 max-w-xl mx-auto">{text}</p>
            </div>

            <div className="flex flex-wrap justify-center gap-4">
              <button
                type="button"
                onClick={() => speak(audio, true)}
                className="btn-step btn-plain px-6 text-xl flex items-center gap-2"
              >
                <Volume2 className="w-6 h-6" aria-hidden="true" />
                {t('Listen')}
              </button>
              {!lastStep && (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  className="btn-step px-8 text-xl flex items-center gap-2"
                >
                  {t('Next')}
                  <ArrowRight className="w-6 h-6" aria-hidden="true" />
                </button>
              )}
              {lastStep && activity && (
                <button type="button" onClick={() => setMode('quiz')} className="btn-step btn-sun px-8 text-xl">
                  {t('Play')}
                </button>
              )}
              {lastStep && canMatch && (
                <button type="button" onClick={() => setMode('match')} className="btn-step px-7 text-xl">
                  {t('Find pairs')}
                </button>
              )}
            </div>
            {!activity && <p className="text-slate-600">{t('Your teacher paused the game for this lesson.')}</p>}

            <div className="flex justify-between pt-4 border-t border-slate-200">
              <button
                type="button"
                disabled={index === 0 && step === 0}
                onClick={() => (step > 0 ? setStep(step - 1) : go(index - 1))}
                className="touch-target pr-4 font-bold text-slate-700 disabled:opacity-35 flex items-center gap-2 cursor-pointer disabled:cursor-default"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                {t('Back')}
              </button>
              <button
                type="button"
                disabled={index >= shown.length - 1}
                onClick={() => go(index + 1)}
                className="touch-target pl-4 font-bold text-slate-700 disabled:opacity-35 flex items-center gap-2 cursor-pointer disabled:cursor-default"
              >
                {t('Skip to next lesson')}
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </article>
      )}
    </div>
  );
};
