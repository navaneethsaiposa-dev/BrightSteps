import React, { useMemo, useRef, useState } from 'react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../i18n/useLanguage';
import { audioService } from '../../services/audioService';
import { shuffled } from '../../services/progress';
import { Picture } from '../common/VisualIllustration';
import { Sunny } from '../common/Sunny';
import { Celebration } from './Celebration';
import { useFinish } from './useFinish';

const PAIRS = { beginner: 3, intermediate: 4, advanced: 6 };

export const MemoryGame: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { lessons, activeStudent } = useApp();
  const { speak } = useAccessibility();
  const { t, tl } = useLanguage();
  const { result, finish, reset } = useFinish();
  const [seed, setSeed] = useState(() => String(Date.now()));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const misses = useRef(0);
  const pairs = PAIRS[activeStudent?.learning_level || 'beginner'];

  const cards = useMemo(() => {
    const pictures = shuffled(lessons.filter((l) => l.category === 'objects' && l.is_enabled), seed).slice(0, pairs);
    return shuffled([...pictures, ...pictures], `${seed}-deal`);
  }, [lessons, pairs, seed]);

  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.includes(cards[i].id)) return;
    audioService.playTap();
    speak(tl(cards[i]).title);
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    if (cards[next[0]].id === cards[next[1]].id) {
      const all = [...found, cards[i].id];
      window.setTimeout(() => {
        audioService.playSuccess();
        setFound(all);
        setOpen([]);
        if (all.length === cards.length / 2) {
          finish({
            lesson: { id: 'game-memory', title: 'Memory cards', category: 'objects' },
            name: 'Memory cards',
            wrong: 0,
            correct: all.length,
            // Some misses are part of the game, so only many extra turns lower the score
            score: Math.max(60, 100 - Math.max(0, misses.current - all.length) * 5),
            adapt: false,
          });
        }
      }, 700);
    } else {
      misses.current += 1;
      window.setTimeout(() => setOpen([]), 1600);
    }
  };

  if (result) {
    return (
      <Celebration
        result={result}
        nextLabel={t('More games')}
        onNext={onDone}
        onAgain={() => {
          reset();
          misses.current = 0;
          setFound([]);
          setOpen([]);
          setSeed(String(Date.now()));
        }}
      />
    );
  }

  return (
    <div className={`grid gap-3 sm:gap-4 mx-auto ${pairs === 6 ? 'grid-cols-3 sm:grid-cols-4 max-w-3xl' : pairs === 4 ? 'grid-cols-2 sm:grid-cols-4 max-w-3xl' : 'grid-cols-2 sm:grid-cols-3 max-w-2xl'}`}>
      {cards.map((card, i) => {
        const up = open.includes(i) || found.includes(card.id);
        return (
          <button
            key={i}
            type="button"
            onClick={() => flip(i)}
            aria-label={up ? tl(card).title : t('Card {n}', { n: i + 1 })}
            style={{ '--c': '#3450dd' } as React.CSSProperties}
            className={`aspect-square p-2 flex flex-col items-center justify-center gap-1 ${up ? 'btn-step btn-plain' : 'beam cursor-pointer'} ${
              found.includes(card.id) ? '!bg-emerald-100' : ''
            }`}
          >
            {up ? (
              <>
                <Picture name={card.lesson_content.visualKey} className="w-[72%] aspect-square" />
                <span className="text-base sm:text-lg leading-tight">{tl(card).title}</span>
              </>
            ) : (
              <Sunny className="w-16 h-16" />
            )}
          </button>
        );
      })}
    </div>
  );
};
