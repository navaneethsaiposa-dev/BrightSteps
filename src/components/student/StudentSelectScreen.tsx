import React from 'react';
import { ArrowLeft, Star, Volume2 } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { MascotBanner } from '../common/MascotBanner';
import { VisualIllustration } from '../common/VisualIllustration';

export const StudentSelectScreen: React.FC = () => {
  const { students, rewards, selectActiveStudent, setScreen, openAuth } = useApp();
  const { speak } = useAccessibility();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setScreen('welcome')}
          className="touch-target px-5 py-3 rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 font-extrabold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <button
          type="button"
          onClick={() => speak('Tap your name card to start learning!', true)}
          className="touch-target px-5 py-3 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-extrabold flex items-center gap-2 cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          Hear Instructions
        </button>
      </div>

      <MascotBanner message="Who is learning today? Tap your card!" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {students.map((student) => {
          const starCount = rewards.filter((r) => r.student_id === student.id).length;
          return (
            <button
              key={student.id}
              type="button"
              onClick={() => {
                selectActiveStudent(student.id);
                speak(`Hello ${student.name}! Let's learn together!`);
                setScreen('student_dashboard');
              }}
              className="student-card-btn bs-surface bg-white rounded-3xl border-3 border-sky-200 hover:border-sky-500 p-6 flex flex-col items-center text-center gap-4 shadow-sm cursor-pointer"
            >
              <VisualIllustration visualKey={student.avatar} size="lg" label={student.name} />
              <div>
                <h2 className="text-2xl font-black text-slate-900">{student.name}</h2>
                <p className="text-sm font-bold text-slate-600 mt-1">
                  Age {student.age_group} •{' '}
                  <span className="capitalize text-sky-700">{student.learning_level}</span>
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-sm">
                <Star className="w-4 h-4 fill-amber-500 text-amber-600" />
                {starCount} Rewards
              </div>
            </button>
          );
        })}
      </div>

      {students.length === 0 && (
        <p className="text-center text-lg font-extrabold text-slate-700">
          No learner cards here yet. Please sign in first.
        </p>
      )}

      <div className="text-center space-y-2">
        <p className="text-xs sm:text-sm font-semibold text-slate-500">
          Teachers can add or manage learner profiles anytime inside the Teacher / Parent Portal.
        </p>
        <button
          type="button"
          onClick={() => openAuth('family')}
          className="text-sm font-extrabold text-sky-700 hover:underline cursor-pointer"
        >
          Sign in or register with your own email
        </button>
      </div>
    </div>
  );
};
