import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../i18n/useLanguage';
import { Picture } from '../common/VisualIllustration';
import { CalmCorner } from './CalmCorner';
import { MemoryGame } from './MemoryGame';
import { TraceGame } from './TraceGame';

const GAMES = [
  { id: 'memory', title: 'Memory cards', text: 'Find two of the same', picture: 'ui_puzzle', colour: '#6d42d8' },
  { id: 'trace', title: 'Draw letters', text: 'Trace with your finger', picture: 'ui_paint', colour: '#c2470f' },
  { id: 'calm', title: 'Calm corner', text: 'Breathe with Sunny', picture: 'ui_calm', colour: '#0b7285' },
] as const;

export const GamesScreen: React.FC = () => {
  const { activeStudent, setScreen } = useApp();
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const [playing, setPlaying] = useState<(typeof GAMES)[number]['id'] | null>(null);
  const game = GAMES.find((g) => g.id === playing);

  if (!activeStudent) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <button type="button" onClick={() => setScreen('student_select')} className="btn-step px-8 text-xl">
          {t('Choose who is playing')}
        </button>
      </div>
    );
  }

  if (game) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPlaying(null)}
            className="touch-target pr-4 font-bold text-sky-700 hover:underline flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            {t('All games')}
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{t(game.title)}</h1>
        </div>
        {game.id === 'memory' && <MemoryGame onDone={() => setPlaying(null)} />}
        {game.id === 'trace' && <TraceGame onDone={() => setPlaying(null)} />}
        {game.id === 'calm' && <CalmCorner />}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <h1 className="text-4xl sm:text-5xl font-extrabold">{t('Games')}</h1>
      <div className="grid sm:grid-cols-3 gap-5">
        {GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => {
              speak(`${t(g.title)}. ${t(g.text)}.`);
              setPlaying(g.id);
            }}
            style={{ backgroundColor: g.colour, color: '#fff' }}
            className="rounded-[2rem] p-7 flex sm:flex-col items-center sm:text-center text-left gap-5 cursor-pointer transition-transform hover:-translate-y-1"
          >
            <span className="rounded-3xl p-4 shrink-0" style={{ backgroundColor: 'rgb(255 255 255 / .92)' }}>
              <Picture name={g.picture} className="w-20 h-20 sm:w-28 sm:h-28" />
            </span>
            <span>
              <span className="block font-extrabold text-2xl sm:text-3xl leading-tight">{t(g.title)}</span>
              <span className="block text-lg mt-1">{t(g.text)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
