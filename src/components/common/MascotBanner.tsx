import React from 'react';
import { Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAccessibility } from '../../context/AccessibilityContext';

export type MascotMood = 'happy' | 'cheering' | 'gentle' | 'celebrating';

interface MascotBannerProps {
  message: string;
  mood?: MascotMood;
  compact?: boolean;
}

export const MascotBanner: React.FC<MascotBannerProps> = ({
  message,
  mood = 'happy',
  compact = false,
}) => {
  const { speak } = useAccessibility();

  const moodColors: Record<MascotMood, string> = {
    happy: 'bg-sky-50 border-sky-300 text-slate-800',
    cheering: 'bg-emerald-50 border-emerald-300 text-slate-800',
    gentle: 'bg-amber-50 border-amber-300 text-slate-800',
    celebrating: 'bg-yellow-50 border-amber-400 text-slate-900',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`bs-surface rounded-3xl border-2 ${moodColors[mood]} ${
        compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'
      } flex items-center justify-between gap-3 shadow-sm`}
    >
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        {/* Sunny the Friendly Mascot */}
        <div
          className={`${
            compact ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-14 h-14 sm:w-16 sm:h-16'
          } rounded-2xl bg-amber-200/80 border-2 border-amber-400 flex items-center justify-center shrink-0 shadow-xs`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 80 80" className="w-11/12 h-11/12">
            <circle cx="40" cy="42" r="28" fill="#FFD166" stroke="#D97706" strokeWidth="3" />
            <circle cx="30" cy="37" r="4" fill="#1E293B" />
            <circle cx="50" cy="37" r="4" fill="#1E293B" />
            <circle cx="31.5" cy="35.5" r="1.4" fill="#FFFFFF" />
            <circle cx="51.5" cy="35.5" r="1.4" fill="#FFFFFF" />
            {mood === 'celebrating' || mood === 'cheering' ? (
              <path
                d="M27 48 Q40 60 53 48"
                stroke="#1E293B"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <path
                d="M30 49 Q40 56 50 49"
                stroke="#1E293B"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
            )}
            <path
              d="M40 6 L44 15 L53 16 L46 22 L48 31 L40 26 L32 31 L34 22 L27 16 L36 15 Z"
              fill="#58CC7A"
              stroke="#15803D"
              strokeWidth="1.5"
            />
          </svg>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
            Sunny Helper
          </p>
          <p className="text-base sm:text-xl font-extrabold leading-snug break-words">
            {message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => speak(message, true)}
        className="touch-target px-4 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-2 shrink-0 shadow-sm cursor-pointer"
        aria-label={`Hear Sunny say: ${message}`}
      >
        <Volume2 className="w-6 h-6" aria-hidden="true" />
        <span className="hidden sm:inline text-sm">Hear</span>
      </button>
    </motion.div>
  );
};
