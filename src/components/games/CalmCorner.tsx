import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useLanguage } from '../../i18n/useLanguage';
import { Sunny } from '../common/Sunny';

/** Slow breathing with Sunny: four seconds in, four seconds out. Nothing is scored. */
export const CalmCorner: React.FC = () => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const [on, setOn] = useState(false);
  const [breathIn, setBreathIn] = useState(true);

  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setBreathIn((v) => !v), 4000);
    return () => window.clearInterval(t);
  }, [on]);

  useEffect(() => {
    if (on) speak(breathIn ? t('Breathe in') : t('Breathe out'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, breathIn]);

  return (
    <div className="panel py-10 px-6 flex flex-col items-center gap-8 text-center">
      <div className="h-72 flex items-center justify-center">
        <motion.div animate={{ scale: on && breathIn ? 1.7 : 1 }} transition={{ duration: 4, ease: 'easeInOut' }}>
          <Sunny className="w-40 h-40" happy={on && !breathIn} />
        </motion.div>
      </div>
      <p className="text-4xl font-extrabold">
        {on ? (breathIn ? t('Breathe in') : t('Breathe out')) : t('Breathe slowly with Sunny')}
      </p>
      <button
        type="button"
        onClick={() => {
          setBreathIn(true);
          setOn(!on);
        }}
        className={`btn-step px-9 text-xl ${on ? 'btn-plain' : 'btn-sun'}`}
      >
        {on ? t('I feel calm now') : t('Start')}
      </button>
    </div>
  );
};
