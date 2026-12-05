import React from 'react';
import { ArrowLeft, Award, Flame, ShieldCheck, Sparkles, Star, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MascotBanner } from '../common/MascotBanner';

export const RewardsScreen: React.FC = () => {
  const { activeStudent, rewards, records, setScreen } = useApp();

  if (!activeStudent) return null;

  const studentRewards = rewards.filter((r) => r.student_id === activeStudent.id);
  const studentRecords = records.filter((r) => r.student_id === activeStudent.id);
  const stars = studentRewards.filter((r) => r.reward_type === 'star').length;
  const badges = studentRewards.filter((r) => r.reward_type !== 'star').length;

  const iconFor = (type: string) => {
    if (type === 'badge') return <Award className="w-8 h-8 text-sky-600" />;
    if (type === 'milestone') return <Trophy className="w-8 h-8 text-emerald-600" />;
    if (type === 'streak') return <Flame className="w-8 h-8 text-orange-500" />;
    return <Star className="w-8 h-8 text-amber-500 fill-amber-400" />;
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setScreen('student_dashboard')}
          className="touch-target px-5 py-3 rounded-2xl bg-white border-2 border-slate-300 hover:bg-slate-50 font-extrabold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to Learning
        </button>
        <h1 className="text-2xl sm:text-3xl font-black">My Stars & Badges</h1>
      </div>

      <MascotBanner
        message={`Amazing work, ${activeStudent.name}! Look at all the rewards you earned!`}
        mood="celebrating"
      />

      {/* Milestone Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bs-surface bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 flex items-center gap-4">
          <Star className="w-12 h-12 text-amber-500 fill-amber-400 shrink-0" />
          <div>
            <p className="text-3xl font-black text-amber-950">{stars}</p>
            <p className="font-bold text-amber-900">Bright Stars</p>
          </div>
        </div>
        <div className="bs-surface bg-sky-50 border-2 border-sky-300 rounded-3xl p-5 flex items-center gap-4">
          <ShieldCheck className="w-12 h-12 text-sky-600 shrink-0" />
          <div>
            <p className="text-3xl font-black text-sky-950">{badges}</p>
            <p className="font-bold text-sky-900">Achievement Badges</p>
          </div>
        </div>
        <div className="bs-surface bg-emerald-50 border-2 border-emerald-300 rounded-3xl p-5 flex items-center gap-4">
          <Sparkles className="w-12 h-12 text-emerald-600 shrink-0" />
          <div>
            <p className="text-3xl font-black text-emerald-950">{studentRecords.length}</p>
            <p className="font-bold text-emerald-900">Activities Completed</p>
          </div>
        </div>
      </div>

      {/* Achievement Cards Grid */}
      {studentRewards.length === 0 ? (
        <div className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-8 text-center">
          <p className="text-xl font-bold text-slate-700">
            Complete your first lesson quiz to earn your first Bright Star!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {studentRewards.map((rew) => (
            <div
              key={rew.id}
              className="bs-surface bg-white rounded-3xl border-2 border-slate-200 p-5 flex items-start gap-4 shadow-xs"
            >
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center shrink-0">
                {iconFor(rew.reward_type)}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
                  {rew.reward_type}
                </span>
                <h3 className="text-lg font-black text-slate-900 leading-snug">
                  {rew.reward_name}
                </h3>
                <p className="text-sm font-semibold text-slate-600 mt-1">{rew.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
