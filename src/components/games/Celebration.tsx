import React from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { rewardText } from '../../i18n';
import { useLanguage } from '../../i18n/useLanguage';
import { Sunny } from '../common/Sunny';
import { Picture } from '../common/VisualIllustration';
import { GameResult } from './useFinish';

const REWARD_PICTURE = { star: 'ui_star', badge: 'ui_medal', milestone: 'ui_trophy', streak: 'ui_fire' };

export const Celebration: React.FC<{
  result: GameResult;
  nextLabel: string;
  onNext: () => void;
  onAgain: () => void;
}> = ({ result, nextLabel, onNext, onAgain }) => {
  const { lessons } = useApp();
  const { lang, t } = useLanguage();
  const extras = result.rewards.filter((r) => r.reward_type !== 'star');
  return (
    <div className="panel p-6 sm:p-10 text-center space-y-6 overflow-hidden">
      <div className="relative w-48 h-40 mx-auto">
        <Sunny className="absolute inset-x-0 bottom-0 mx-auto w-32 h-32" happy />
        {[-70, 0, 70].map((x, i) => (
          <motion.div
            key={x}
            className="absolute left-1/2 top-0 -ml-6"
            initial={{ y: 70, x: 0, scale: 0 }}
            animate={{ y: x === 0 ? -6 : 18, x, scale: 1 }}
            transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 220, damping: 13 }}
          >
            <Picture name="ui_star" className="w-12 h-12" />
          </motion.div>
        ))}
      </div>
      <h2 className="text-4xl sm:text-5xl font-extrabold">{t('Great job!')}</h2>
      {extras.map((r) => (
        <p key={r.id} className="inline-flex items-center gap-3 mx-2 text-xl font-bold">
          <Picture name={REWARD_PICTURE[r.reward_type]} className="w-10 h-10" />
          {rewardText(r.reward_name, lang, lessons)}
        </p>
      ))}
      {result.feedback && result.feedback.reason !== 'unchanged' && (
        <p className="text-lg text-slate-700">{t(result.feedback.message)}</p>
      )}
      {!result.saved && (
        <p role="alert" className="font-bold text-amber-800">
          {t('We could not save this star. Please ask a grown-up to check the internet.')}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-4 pt-2">
        <button type="button" onClick={onAgain} className="btn-step btn-plain px-7 text-xl">
          {t('Play again')}
        </button>
        <button type="button" onClick={onNext} autoFocus className="btn-step btn-go px-9 text-xl">
          {nextLabel}
        </button>
      </div>
    </div>
  );
};
