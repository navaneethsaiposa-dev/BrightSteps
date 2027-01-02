import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../i18n/useLanguage';
import { MODULE_METADATA } from '../../data/seedLessons';
import { dateOnly, goalProgress, sortGoals } from '../../services/goals';
import { completedLessonIds, doneToday, nextLesson, streakDays } from '../../services/progress';
import { ModuleCategory } from '../../types/database';
import { Sunny } from '../common/Sunny';
import { Picture, VisualIllustration } from '../common/VisualIllustration';

const DAILY_GOAL = 3;
const SUBJECTS = Object.keys(MODULE_METADATA) as ModuleCategory[];

export const StudentDashboard: React.FC = () => {
  const { activeStudent, currentUser, goals, lessons, records, setSelectedCategory, setStartLessonId, setScreen } =
    useApp();
  const { speak } = useAccessibility();
  const { t, tl } = useLanguage();

  if (!activeStudent) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <Sunny className="w-28 h-28 mx-auto" />
        <p className="text-2xl font-extrabold">{t('Let’s find your picture first.')}</p>
        <button type="button" onClick={() => setScreen('student_select')} className="btn-step px-8 text-xl">
          {t('Choose who is learning')}
        </button>
      </div>
    );
  }

  const mine = records.filter((r) => r.student_id === activeStudent.id);
  const done = completedLessonIds(mine);
  const subjects = activeStudent.assigned_modules.length > 0 ? activeStudent.assigned_modules : SUBJECTS;
  const next = nextLesson(lessons, mine, subjects);
  const today = doneToday(mine);
  const streak = streakDays(mine);
  // No dates here, so a child never feels late. A reached goal stays for the rest of that day.
  const myGoals = sortGoals(
    goals.filter((g) => g.student_id === activeStudent.id).map((g) => goalProgress(g, mine))
  )
    .filter((p) => !p.reachedAt || dateOnly(new Date(p.reachedAt)) === dateOnly(new Date()))
    .flatMap((p) =>
      p.goal.category && p.goal.target && subjects.includes(p.goal.category)
        ? [{ id: p.goal.id, category: p.goal.category, target: p.goal.target, done: p.done }]
        : []
    )
    .slice(0, 2);

  const open = (cat: ModuleCategory, lessonId: string | null = null) => {
    setSelectedCategory(cat);
    setStartLessonId(lessonId);
    speak(t('Opening {subject}', { subject: t(MODULE_METADATA[cat].title) }));
    setScreen('student_module');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Picture
            name={activeStudent.avatar === 'star' ? 'ui_star' : activeStudent.avatar}
            className="w-16 h-16 sm:w-20 sm:h-20"
          />
          <h1 className="text-4xl sm:text-5xl font-extrabold leading-none">{t('Hi, {name}!', { name: activeStudent.name })}</h1>
        </div>
        {currentUser?.role !== 'student' && (
          <button
            type="button"
            onClick={() => setScreen('student_select')}
            className="touch-target px-4 font-bold text-sky-700 hover:underline cursor-pointer"
          >
            {t('Change learner')}
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-[1.7fr_1fr] gap-5">
        {next ? (
          <button
            type="button"
            onClick={() => open(next.category, next.id)}
            style={{ backgroundColor: MODULE_METADATA[next.category].accentColor, color: '#fff' }}
            className="rounded-[2rem] p-6 sm:p-8 text-left flex flex-wrap sm:flex-nowrap items-center gap-6 cursor-pointer transition-transform hover:-translate-y-1"
          >
            <VisualIllustration
              visualKey={next.lesson_content.visualKey}
              colourHex={next.lesson_content.colourHex}
              size="xl"
            />
            <span className="space-y-4 min-w-0">
              <span className="block">
                <span className="block text-lg">{t('Your next step')}</span>
                <span className="block font-extrabold text-3xl sm:text-4xl leading-tight">{tl(next).title}</span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-2xl px-6 py-3 font-extrabold text-xl" style={{ backgroundColor: '#ffc233', color: '#151e47' }}>
                {t('Go')}
                <ArrowRight className="w-6 h-6" aria-hidden="true" />
              </span>
            </span>
          </button>
        ) : (
          <div className="panel p-8 flex items-center gap-5">
            <Picture name="ui_trophy" className="w-24 h-24" />
            <p className="text-2xl font-extrabold">{t('You finished every lesson! Pick any one to play again.')}</p>
          </div>
        )}

        <div className="panel p-6 flex flex-col justify-center gap-5">
          <div>
            <h2 className="text-xl font-extrabold">{t('Today’s stars')}</h2>
            <div
              className="flex gap-2 mt-2"
              role="img"
              aria-label={t('{count} of {total} stars today', { count: Math.min(today, DAILY_GOAL), total: DAILY_GOAL })}
            >
              {Array.from({ length: DAILY_GOAL }, (_, i) => (
                <Picture
                  key={i}
                  name="ui_star"
                  className={`w-14 h-14 ${i < today ? '' : 'grayscale opacity-25'}`}
                />
              ))}
            </div>
            <p className="mt-2 text-slate-700">
              {today >= DAILY_GOAL
                ? t('You got all three. Well done!')
                : DAILY_GOAL - today === 1
                  ? t('Play {n} more activity.', { n: 1 })
                  : t('Play {n} more activities.', { n: DAILY_GOAL - today })}
            </p>
          </div>
          {streak > 0 && (
            <p className="flex items-center gap-2 text-lg font-bold">
              <Picture name="ui_fire" className="w-8 h-8" />
              {streak === 1 ? t('{n} day in a row', { n: 1 }) : t('{n} days in a row', { n: streak })}
            </p>
          )}
        </div>
      </div>

      {myGoals.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold">{myGoals.length === 1 ? t('My goal') : t('My goals')}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {myGoals.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => open(g.category)}
                className="panel p-5 text-left flex items-center gap-4 cursor-pointer transition-transform hover:-translate-y-1"
              >
                <Picture name={g.done >= g.target ? 'ui_trophy' : MODULE_METADATA[g.category].picture} className="w-16 h-16 shrink-0" />
                <span className="flex-1 min-w-0 space-y-2">
                  <span className="block font-extrabold text-xl leading-tight">{t(MODULE_METADATA[g.category].title)}</span>
                  <span className="block text-slate-700">
                    {g.done >= g.target ? t('You reached your goal!') : t('{count} of {total} done', { count: g.done, total: g.target })}
                  </span>
                  <span className="block h-3 rounded-full bg-slate-100 overflow-hidden">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(g.done / g.target) * 100}%`, backgroundColor: MODULE_METADATA[g.category].accentColor }}
                    />
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold">{t('Choose what to learn')}</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {SUBJECTS.map((cat) => {
            const meta = MODULE_METADATA[cat];
            const all = lessons.filter((l) => l.category === cat && l.is_enabled);
            const count = all.filter((l) => done.has(l.id)).length;
            const allowed = subjects.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                disabled={!allowed}
                onClick={() => open(cat)}
                className="panel p-5 text-left flex flex-col gap-4 cursor-pointer transition-transform hover:-translate-y-1 disabled:opacity-55 disabled:cursor-not-allowed disabled:transform-none"
              >
                <span className="flex items-start justify-between">
                  <Picture name={meta.picture} className="w-16 h-16 sm:w-20 sm:h-20" />
                  {!allowed && <Lock className="w-6 h-6 text-slate-500" aria-label={t('Paused by your teacher')} />}
                </span>
                <span className="block">
                  <span className="block font-extrabold text-xl sm:text-2xl leading-tight">{t(meta.title)}</span>
                  <span className="block text-slate-600 mt-1">
                    {allowed ? t('{count} of {total} done', { count, total: all.length }) : t('Your teacher paused this')}
                  </span>
                </span>
                <span className="block h-3 rounded-full bg-slate-100 overflow-hidden mt-auto">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${all.length ? (count / all.length) * 100 : 0}%`,
                      backgroundColor: meta.accentColor,
                    }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
