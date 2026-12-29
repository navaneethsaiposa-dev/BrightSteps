import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { streakDays } from '../../services/progress';
import { Reward } from '../../types/database';
import { MascotBanner } from '../common/MascotBanner';
import { Picture } from '../common/VisualIllustration';

const PICTURE: Record<Reward['reward_type'], string> = {
  star: 'ui_star',
  badge: 'ui_medal',
  milestone: 'ui_trophy',
  streak: 'ui_fire',
};

export const RewardsScreen: React.FC = () => {
  const { activeStudent, rewards, records, setScreen } = useApp();

  // The same lesson can earn a star many times, so show it once with a count
  const { stars, badges } = useMemo(() => {
    const mine = rewards.filter((r) => r.student_id === activeStudent?.id);
    const grouped = new Map<string, { reward: Reward; count: number }>();
    for (const r of mine.filter((m) => m.reward_type === 'star')) {
      const seen = grouped.get(r.reward_name);
      if (seen) seen.count += 1;
      else grouped.set(r.reward_name, { reward: r, count: 1 });
    }
    return { stars: [...grouped.values()], badges: mine.filter((r) => r.reward_type !== 'star') };
  }, [rewards, activeStudent]);

  if (!activeStudent) return null;
  const mine = records.filter((r) => r.student_id === activeStudent.id);
  const starTotal = stars.reduce((n, s) => n + s.count, 0);
  const streak = streakDays(mine);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <h1 className="text-4xl sm:text-5xl font-extrabold">My rewards</h1>
      <MascotBanner
        message={
          starTotal > 0
            ? `You have ${starTotal} ${starTotal === 1 ? 'star' : 'stars'}, ${activeStudent.name}!`
            : 'Play one game to win your first star.'
        }
        mood="celebrating"
      />

      {starTotal === 0 && badges.length === 0 ? (
        <button type="button" onClick={() => setScreen('student_dashboard')} className="btn-step btn-sun px-8 text-xl">
          Win my first star
        </button>
      ) : (
        <>
          {(badges.length > 0 || streak > 1) && (
            <section className="space-y-4">
              <h2 className="text-2xl font-extrabold">Badges</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {streak > 1 && (
                  <div className="panel p-5 flex items-center gap-4">
                    <Picture name="ui_fire" className="w-16 h-16" />
                    <p className="text-xl font-extrabold leading-tight">{streak} days in a row right now</p>
                  </div>
                )}
                {badges.map((b) => (
                  <div key={b.id} className="panel p-5 flex items-center gap-4">
                    <Picture name={PICTURE[b.reward_type]} className="w-16 h-16" />
                    <div className="min-w-0">
                      <p className="text-xl font-extrabold leading-tight">{b.reward_name}</p>
                      <p className="text-slate-600">{b.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {stars.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-2xl font-extrabold">Stars</h2>
              <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {stars.map(({ reward, count }) => (
                  <li key={reward.id} className="panel p-4 text-center">
                    <Picture name="ui_star" className="w-14 h-14 mx-auto" />
                    <p className="font-bold mt-2 leading-tight">{reward.reward_name.replace(/ Star$/, '')}</p>
                    {count > 1 && <p className="text-slate-600">{count} times</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
};
