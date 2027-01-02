import React from 'react';
import { ArrowRight, GraduationCap, UserRound } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { MODULE_METADATA } from '../../data/seedLessons';
import { LANGUAGE_HEADING, LANGUAGES } from '../../i18n';
import { useLanguage } from '../../i18n/useLanguage';
import { ModuleCategory } from '../../types/database';
import { Sunny } from '../common/Sunny';
import { Picture } from '../common/VisualIllustration';

const SUBJECTS = Object.keys(MODULE_METADATA) as ModuleCategory[];

export const WelcomeScreen: React.FC = () => {
  const { speak, setLanguage } = useAccessibility();
  const { lang, t } = useLanguage();
  const { setScreen, openAuth, currentUser, setSelectedCategory, activeStudent } = useApp();

  const start = () => {
    speak(t("Let's learn together!"));
    setScreen(currentUser?.role === 'student' ? 'student_dashboard' : 'student_select');
  };

  const openSubject = (cat: ModuleCategory) => {
    setSelectedCategory(cat);
    speak(`${t(MODULE_METADATA[cat].title)}. ${t(MODULE_METADATA[cat].subtitle)}`);
    setScreen(activeStudent && currentUser ? 'student_module' : 'student_select');
  };

  return (
    <div className="home max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-14 grid lg:grid-cols-[1fr_1.15fr] gap-10 lg:gap-14 items-center">
      <section className="space-y-6">
        <div role="group" aria-label={LANGUAGE_HEADING} className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <button
              key={l.id}
              type="button"
              lang={l.id}
              aria-pressed={lang === l.id}
              onClick={() => setLanguage(l.id)}
              className={`touch-target px-5 rounded-full font-bold text-lg cursor-pointer ${
                lang === l.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 border border-slate-300'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <h1 className="text-5xl sm:text-6xl xl:text-7xl font-extrabold leading-[0.98]">
          {t('Learning, one bright step at a time')}
        </h1>
        <p className="text-xl text-slate-700 max-w-[34ch]">
          {t('Picture lessons, a friendly voice and calm games for children who learn at their own pace.')}
        </p>
        <div className="flex flex-wrap gap-4">
          <button type="button" onClick={start} className="btn-step btn-sun px-8 text-2xl flex items-center gap-3 min-h-[68px]">
            {t('Start learning')}
            <ArrowRight className="w-7 h-7" aria-hidden="true" />
          </button>
        </div>
        {!currentUser && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 pt-2">
            <button
              type="button"
              onClick={() => openAuth('family')}
              className="touch-target font-bold text-sky-700 hover:underline flex items-center gap-2 cursor-pointer"
            >
              <UserRound className="w-5 h-5" aria-hidden="true" />
              {t('Student & Parent Login')}
            </button>
            <button
              type="button"
              onClick={() => openAuth('staff')}
              className="touch-target font-bold text-sky-700 hover:underline flex items-center gap-2 cursor-pointer"
            >
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
              {t('Admin & Teacher Login')}
            </button>
          </div>
        )}
      </section>

      {/* Sunny is the sun, and the six subjects are the planets around it */}
      <section aria-label={t('What you can learn')}>
        <div className="hidden sm:block relative w-full max-w-[38rem] aspect-square mx-auto">
          <div className="absolute inset-[15%] rounded-full border-2 border-dashed" style={{ borderColor: 'var(--bs-line)' }} />
          <div className="absolute inset-[30%] rounded-full border-2" style={{ borderColor: 'var(--bs-line)' }} />
          <div
            className="absolute inset-[33%] rounded-full"
            style={{ background: 'radial-gradient(closest-side, rgb(255 194 51 / .55), transparent)' }}
          />
          <Sunny className="bob absolute inset-[37%] w-[26%] h-[26%]" happy />
          {SUBJECTS.map((cat, i) => {
            const meta = MODULE_METADATA[cat];
            const turn = ((i * 60 - 90) * Math.PI) / 180;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => openSubject(cat)}
                style={
                  {
                    '--c': meta.accentColor,
                    left: `${50 + 36 * Math.cos(turn)}%`,
                    top: `${50 + 36 * Math.sin(turn)}%`,
                  } as React.CSSProperties
                }
                className="planet absolute w-[27%] h-[27%] -translate-x-1/2 -translate-y-1/2 px-3 flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform hover:scale-105"
              >
                <Picture drawn name={meta.picture} className="w-[38%] h-[38%]" />
                <span className="font-extrabold text-base xl:text-lg leading-tight text-center">{t(meta.title)}</span>
              </button>
            );
          })}
        </div>

        <div className="sm:hidden grid grid-cols-2 gap-3">
          {SUBJECTS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => openSubject(cat)}
              style={{ '--c': MODULE_METADATA[cat].accentColor } as React.CSSProperties}
              className="beam !rounded-3xl p-4 min-h-20 flex items-center gap-3 text-left cursor-pointer"
            >
              <Picture drawn name={MODULE_METADATA[cat].picture} className="w-10 h-10" />
              <span className="font-extrabold leading-tight min-w-0">{t(MODULE_METADATA[cat].title)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
