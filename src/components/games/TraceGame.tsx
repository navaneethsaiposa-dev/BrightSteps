import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useLanguage } from '../../i18n/useLanguage';
import { audioService } from '../../services/audioService';
import { Celebration } from './Celebration';
import { useFinish } from './useFinish';

const SETS = {
  'A to Z': 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  '1 to 9': '123456789'.split(''),
};
const SIZE = 480;
const PEN = 46;
const INKS = ['#3450dd', '#b9266a', '#0b7a53', '#c2470f'];

/** Draw over a big letter with a finger or mouse. Done when most of the letter is covered. */
export const TraceGame: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { speak } = useAccessibility();
  const { t } = useLanguage();
  const { result, finish, reset } = useFinish();
  const [set, setSet] = useState<keyof typeof SETS>('A to Z');
  const [index, setIndex] = useState(0);
  const [ink, setInk] = useState(INKS[0]);
  const [covered, setCovered] = useState(0);
  const ink2d = useRef<HTMLCanvasElement>(null);
  const guide = useRef<HTMLCanvasElement>(null);
  const targets = useRef<Array<{ x: number; y: number; hit: boolean }>>([]);
  const last = useRef<{ x: number; y: number } | null>(null);
  const glyph = SETS[set][index];

  const instruction =
    set === 'A to Z' ? t('Draw over the letter {glyph}', { glyph }) : t('Draw over the number {glyph}', { glyph });

  const clear = useCallback(() => {
    ink2d.current?.getContext('2d')?.clearRect(0, 0, SIZE, SIZE);
    targets.current.forEach((t) => (t.hit = false));
    setCovered(0);
  }, []);

  useEffect(() => {
    let live = true;
    const draw = () => {
      const ctx = guide.current?.getContext('2d', { willReadFrequently: true });
      if (!ctx || !live) return;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = '#c9d3ea';
      ctx.font = `700 ${SIZE * 0.86}px "Atkinson Hyperlegible", sans-serif`;
      ctx.textAlign = 'center';
      const m = ctx.measureText(glyph);
      ctx.fillText(glyph, SIZE / 2, SIZE / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
      targets.current = [];
      for (let y = 8; y < SIZE; y += 16)
        for (let x = 8; x < SIZE; x += 16)
          if (data[(y * SIZE + x) * 4 + 3] > 128) targets.current.push({ x, y, hit: false });
      clear();
    };
    // Wait for the letter font, or the shape would be a different one
    document.fonts.load(`700 100px "Atkinson Hyperlegible"`, glyph).then(draw, draw);
    speak(instruction);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glyph, set, result === null]);

  const point = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * SIZE, y: ((e.clientY - box.top) / box.height) * SIZE };
  };

  const stroke = (to: { x: number; y: number }) => {
    const ctx = ink2d.current?.getContext('2d');
    const from = last.current || to;
    if (!ctx) return;
    ctx.strokeStyle = ink;
    ctx.lineWidth = PEN;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 10));
    for (let i = 0; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      for (const t of targets.current) if (!t.hit && Math.hypot(t.x - x, t.y - y) < PEN / 2 + 6) t.hit = true;
    }
    last.current = to;
  };

  const lift = () => {
    if (!last.current) return;
    last.current = null;
    const share = targets.current.filter((t) => t.hit).length / Math.max(1, targets.current.length);
    setCovered(share);
    if (share >= 0.8) {
      audioService.playSuccess();
      finish({
        lesson: {
          id: `game-trace-${glyph.toLowerCase()}`,
          title: `Tracing ${glyph}`,
          category: set === 'A to Z' ? 'alphabets' : 'numbers',
        },
        name: `Tracing ${glyph}`,
        wrong: 0,
        correct: 1,
        adapt: false,
      });
    }
  };

  if (result) {
    return (
      <Celebration
        result={result}
        nextLabel={index < SETS[set].length - 1 ? t('Next: {glyph}', { glyph: SETS[set][index + 1] }) : t('More games')}
        onNext={() => {
          if (index === SETS[set].length - 1) return onDone();
          reset();
          setIndex(index + 1);
        }}
        onAgain={reset}
      />
    );
  }

  return (
    <div className="grid lg:grid-cols-[30rem_1fr] gap-6 items-start">
      <div className="panel relative w-full max-w-[30rem] aspect-square mx-auto overflow-hidden">
        <canvas ref={guide} width={SIZE} height={SIZE} className="absolute inset-0 w-full h-full" />
        <canvas
          ref={ink2d}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={t('Drawing area for {glyph}', { glyph })}
          className="absolute inset-0 w-full h-full touch-none cursor-crosshair opacity-80"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            last.current = null;
            stroke(point(e));
          }}
          onPointerMove={(e) => last.current && stroke(point(e))}
          onPointerUp={lift}
          onPointerCancel={lift}
        />
      </div>
      <div className="space-y-6">
        <h2 className="text-3xl font-extrabold">{instruction}</h2>
        <div className="h-4 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label={t('Letter covered')} aria-valuenow={Math.round(covered * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.min(100, (covered / 0.8) * 100)}%` }} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {INKS.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-label={t(['Blue', 'Pink', 'Green', 'Orange'][i])}
              aria-pressed={ink === c}
              onClick={() => setInk(c)}
              style={{ backgroundColor: c }}
              className={`w-12 h-12 rounded-full cursor-pointer ${ink === c ? 'ring-4 ring-offset-2 ring-slate-900' : ''}`}
            />
          ))}
          <button type="button" onClick={clear} className="btn-step btn-plain px-5 flex items-center gap-2">
            <Eraser className="w-5 h-5" aria-hidden="true" />
            {t('Start again')}
          </button>
        </div>
        <div className="flex gap-2">
          {(Object.keys(SETS) as Array<keyof typeof SETS>).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={set === s}
              onClick={() => {
                setSet(s);
                setIndex(0);
              }}
              className={`touch-target px-5 rounded-full font-bold cursor-pointer ${set === s ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'}`}
            >
              {t(s)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {SETS[set].map((g, i) => (
            <button
              key={g}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`w-12 h-12 rounded-xl font-extrabold text-xl cursor-pointer ${i === index ? 'bg-sky-600 text-white' : 'bg-white border border-slate-300'}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
