import React from 'react';
import {
  ArrowRight,
  GraduationCap,
  SlidersHorizontal,
  Sparkles,
  Users,
  Volume2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { MODULE_METADATA } from '../../data/seedLessons';
import { ModuleCategory } from '../../types/database';
import { MascotBanner } from '../common/MascotBanner';
import { VisualIllustration } from '../common/VisualIllustration';

const CATEGORY_VISUALS: Record<ModuleCategory, string> = {
  alphabets: 'apple',
  numbers: 'star',
  shapes: 'circle',
  colours: 'rainbow',
  objects: 'dog',
  daily_life: 'wash_hands',
};

export const WelcomeScreen: React.FC = () => {
  const { speak, setSettingsOpen } = useAccessibility();
  const { setScreen, openAuth } = useApp();

  const introAudio =
    'Welcome to BrightSteps! Let us learn together. Tap Start Learning to pick your profile and explore letters, numbers, shapes, colours, objects, and daily life skills.';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bs-surface bg-white rounded-3xl border-2 border-sky-200 p-6 sm:p-10 shadow-md text-center space-y-6"
      >
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-100 text-sky-900 text-sm font-extrabold">
          <Sparkles className="w-4 h-4 text-sky-700" />
          Project ID: 25SCP06 • Inclusive Self-Paced Learning
        </div>

        <div className="flex flex-col items-center gap-3">
          <img
            src="/icon.svg"
            alt="BrightSteps Mascot Logo"
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl shadow-md"
          />
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
            BrightSteps Learning
          </h1>
          <p className="text-lg sm:text-xl font-bold text-slate-600 max-w-2xl">
            Simple visual lessons, friendly voice guidance, and fun games at your own pace.
          </p>
        </div>

        <div className="max-w-2xl mx-auto">
          <MascotBanner message="Let's learn together! Tap Start Learning when you are ready." />
        </div>

        {/* Primary CTA Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <button
            type="button"
            onClick={() => {
              speak("Let's learn together! Pick your profile.");
              setScreen('student_select');
            }}
            className="touch-target px-8 py-5 rounded-3xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xl sm:text-2xl flex items-center gap-3 shadow-lg cursor-pointer"
          >
            Start Learning
            <ArrowRight className="w-7 h-7" />
          </button>

          <button
            type="button"
            onClick={() => speak(introAudio, true)}
            className="touch-target px-6 py-5 rounded-3xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-extrabold text-lg flex items-center gap-2 border-2 border-emerald-300 cursor-pointer"
          >
            <Volume2 className="w-6 h-6" />
            Audio Help
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="touch-target px-6 py-5 rounded-3xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-lg flex items-center gap-2 border-2 border-amber-300 cursor-pointer"
          >
            <SlidersHorizontal className="w-6 h-6" />
            Accessibility
          </button>
        </div>
      </motion.section>

      {/* Simple 3-Step Visual Guide */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { step: '1', title: 'Pick Your Name', text: 'Choose your friendly animal profile.' },
          { step: '2', title: 'Look & Listen', text: 'See big pictures and tap to hear words.' },
          { step: '3', title: 'Earn Stars', text: 'Play calm games with unlimited tries.' },
        ].map((item) => (
          <div
            key={item.step}
            className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-5 flex items-center gap-4 shadow-xs"
          >
            <span className="w-12 h-12 rounded-2xl bg-sky-600 text-white font-black text-xl flex items-center justify-center shrink-0">
              {item.step}
            </span>
            <div>
              <h2 className="font-black text-lg text-slate-900">{item.title}</h2>
              <p className="text-sm font-semibold text-slate-600">{item.text}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Illustrated Learning Categories Preview */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-black text-slate-900">What We Will Learn</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openAuth('family')}
              className="touch-target px-4 py-2.5 rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Users className="w-5 h-5 text-emerald-700" />
              Student & Parent Login
            </button>
            <button
              type="button"
              onClick={() => openAuth('staff')}
              className="touch-target px-4 py-2.5 rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
            >
              <GraduationCap className="w-5 h-5 text-sky-700" />
              Admin & Teacher Login
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {(Object.keys(MODULE_METADATA) as ModuleCategory[]).map((cat) => {
            const meta = MODULE_METADATA[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  speak(`${meta.title}. ${meta.subtitle}`);
                  setScreen('student_select');
                }}
                className={`student-card-btn bs-surface bg-white rounded-3xl border-2 ${meta.borderClass} p-4 flex flex-col items-center text-center gap-3 shadow-xs cursor-pointer`}
              >
                <VisualIllustration visualKey={CATEGORY_VISUALS[cat]} size="md" />
                <div>
                  <p className="font-black text-base text-slate-900">{meta.title}</p>
                  <p className="text-xs font-semibold text-slate-600 mt-0.5">{meta.shortTitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
