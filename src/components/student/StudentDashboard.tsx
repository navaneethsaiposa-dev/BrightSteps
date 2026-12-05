import React from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Star,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { MODULE_METADATA } from '../../data/seedLessons';
import { ModuleCategory } from '../../types/database';
import { MascotBanner } from '../common/MascotBanner';
import { VisualIllustration } from '../common/VisualIllustration';

const CARD_VISUALS: Record<ModuleCategory, string> = {
  alphabets: 'apple',
  numbers: 'star',
  shapes: 'circle',
  colours: 'rainbow',
  objects: 'dog',
  daily_life: 'wash_hands',
};

export const StudentDashboard: React.FC = () => {
  const {
    activeStudent,
    lessons,
    records,
    rewards,
    setSelectedCategory,
    setScreen,
  } = useApp();
  const { speak } = useAccessibility();

  if (!activeStudent) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center space-y-4">
        <p className="text-xl font-bold">Please pick a student profile first.</p>
        <button
          type="button"
          onClick={() => setScreen('student_select')}
          className="touch-target px-6 py-3 rounded-2xl bg-sky-600 text-white font-bold"
        >
          Choose Profile
        </button>
      </div>
    );
  }

  const studentRecords = records.filter((r) => r.student_id === activeStudent.id);
  const completedLessonIds = new Set(
    studentRecords.filter((r) => r.completion_status === 'completed').map((r) => r.lesson_id)
  );
  const studentRewards = rewards.filter((r) => r.student_id === activeStudent.id);

  const assignedCategories =
    activeStudent.assigned_modules.length > 0
      ? activeStudent.assigned_modules
      : (Object.keys(MODULE_METADATA) as ModuleCategory[]);

  const totalEnabledLessons = lessons.filter(
    (l) => l.is_enabled && assignedCategories.includes(l.category)
  ).length;
  const totalCompletedCount = lessons.filter(
    (l) =>
      l.is_enabled &&
      assignedCategories.includes(l.category) &&
      completedLessonIds.has(l.id)
  ).length;
  const overallPercent =
    totalEnabledLessons > 0
      ? Math.round((totalCompletedCount / totalEnabledLessons) * 100)
      : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Student Profile & Simple Visual Progress */}
      <section className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <VisualIllustration
            visualKey={activeStudent.avatar}
            size="md"
            label={activeStudent.name}
          />
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
              Hi, {activeStudent.name}!
            </h1>
            <p className="text-sm sm:text-base font-bold text-slate-600">
              Level:{' '}
              <span className="capitalize text-sky-700">{activeStudent.learning_level}</span> •{' '}
              {totalCompletedCount} lessons completed
            </p>
          </div>
        </div>

        {/* Simple Visual Progress + Rewards Button */}
        <div className="w-full lg:w-auto flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px] sm:min-w-[240px] p-3 rounded-2xl bg-sky-50 border-2 border-sky-200">
            <div className="flex justify-between text-xs font-extrabold text-sky-900 mb-1.5">
              <span>My Progress</span>
              <span>{overallPercent}%</span>
            </div>
            <div className="h-4 rounded-full bg-white border border-sky-200 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${Math.max(6, overallPercent)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setScreen('student_rewards')}
            className="touch-target px-5 py-3.5 rounded-2xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-300 text-amber-950 font-extrabold flex items-center gap-2 cursor-pointer"
          >
            <Award className="w-5 h-5 text-amber-700" />
            <span>{studentRewards.length} Rewards</span>
          </button>

          <div className="px-4 py-3.5 rounded-2xl bg-orange-50 border-2 border-orange-200 text-orange-900 font-extrabold flex items-center gap-1.5 text-sm">
            <Flame className="w-5 h-5 text-orange-500" />
            <span>{activeStudent.streak_days}d Streak</span>
          </div>

          <button
            type="button"
            onClick={() => setScreen('student_select')}
            className="touch-target px-4 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <UserCheck className="w-5 h-5" />
            Switch
          </button>
        </div>
      </section>

      <MascotBanner message="Pick a big card below to start learning!" compact />

      {/* 6 Large Learning Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {(Object.keys(MODULE_METADATA) as ModuleCategory[]).map((cat) => {
          const meta = MODULE_METADATA[cat];
          const isAssigned = assignedCategories.includes(cat);
          const catLessons = lessons.filter((l) => l.category === cat && l.is_enabled);
          const doneCount = catLessons.filter((l) => completedLessonIds.has(l.id)).length;
          const pct = catLessons.length > 0 ? Math.round((doneCount / catLessons.length) * 100) : 0;

          return (
            <div
              key={cat}
              className={`bs-surface bg-white rounded-3xl border-3 ${meta.borderClass} p-6 shadow-sm flex flex-col justify-between gap-5 ${
                !isAssigned ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <VisualIllustration visualKey={CARD_VISUALS[cat]} size="lg" label={meta.title} />

                <button
                  type="button"
                  onClick={() => speak(`${meta.title}. ${meta.subtitle}`, true)}
                  className="touch-target p-3 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 cursor-pointer"
                  aria-label={`Hear about ${meta.title}`}
                >
                  <Volume2 className="w-6 h-6" />
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-2xl font-black text-slate-900">{meta.title}</h2>
                  {doneCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                      <CheckCircle2 className="w-4 h-4" />
                      {doneCount}/{catLessons.length}
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base font-bold text-slate-600 mt-1">
                  {meta.subtitle}
                </p>
              </div>

              <div className="space-y-3">
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <button
                  type="button"
                  disabled={!isAssigned}
                  onClick={() => {
                    setSelectedCategory(cat);
                    speak(`Opening ${meta.title}`);
                    setScreen('student_module');
                  }}
                  className="w-full student-card-btn py-4 px-5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white font-black text-lg flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Star className="w-5 h-5 fill-amber-300 text-amber-300" />
                  {isAssigned ? `Open ${meta.shortTitle}` : 'Paused by Teacher'}
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
