import React from 'react';
import { Volume2 } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useLanguage } from '../../i18n/useLanguage';
import { Sunny } from './Sunny';

export type MascotMood = 'happy' | 'cheering' | 'gentle' | 'celebrating';

/** Sunny saying one short thing. Tapping the bubble reads it aloud. */
export const MascotBanner: React.FC<{ message: string; mood?: MascotMood }> = ({
  message,
  mood = 'happy',
}) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-3">
      <Sunny className="w-16 h-16 sm:w-20 sm:h-20" happy={mood === 'celebrating' || mood === 'cheering'} />
      <button
        type="button"
        onClick={() => speak(message, true)}
        aria-label={t('Hear: {message}', { message })}
        className="panel touch-target flex-1 min-w-0 px-5 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
      >
        <span className="text-lg sm:text-xl font-bold leading-snug" aria-live="polite">
          {message}
        </span>
        <Volume2 className="w-6 h-6 text-sky-600 shrink-0" aria-hidden="true" />
      </button>
    </div>
  );
};
