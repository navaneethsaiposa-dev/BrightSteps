import React from 'react';

interface VisualIllustrationProps {
  visualKey: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  colourHex?: string;
  label?: string;
}

const SIZE_CLASSES = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
  xl: 'w-36 h-36 sm:w-44 sm:h-44',
};

const EMOJI_AND_BG: Record<string, { emoji: string; bg: string; ring: string }> = {
  apple: { emoji: '🍎', bg: 'bg-red-50', ring: 'ring-red-200' },
  ball: { emoji: '⚽', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  cat: { emoji: '🐱', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  dog: { emoji: '🐶', bg: 'bg-orange-50', ring: 'ring-orange-200' },
  elephant: { emoji: '🐘', bg: 'bg-slate-100', ring: 'ring-slate-300' },
  fish: { emoji: '🐟', bg: 'bg-cyan-50', ring: 'ring-cyan-200' },
  grapes: { emoji: '🍇', bg: 'bg-purple-50', ring: 'ring-purple-200' },
  house: { emoji: '🏠', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  ice_cream: { emoji: '🍦', bg: 'bg-pink-50', ring: 'ring-pink-200' },
  jug: { emoji: '🫗', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  kite: { emoji: '🪁', bg: 'bg-yellow-50', ring: 'ring-yellow-200' },
  lion: { emoji: '🦁', bg: 'bg-amber-50', ring: 'ring-amber-300' },
  moon: { emoji: '🌙', bg: 'bg-indigo-50', ring: 'ring-indigo-200' },
  nest: { emoji: '🪺', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  orange_fruit: { emoji: '🍊', bg: 'bg-orange-50', ring: 'ring-orange-200' },
  pencil: { emoji: '✏️', bg: 'bg-yellow-50', ring: 'ring-yellow-200' },
  crown: { emoji: '👑', bg: 'bg-amber-50', ring: 'ring-amber-300' },
  rainbow: { emoji: '🌈', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  sun: { emoji: '☀️', bg: 'bg-yellow-50', ring: 'ring-yellow-300' },
  tree: { emoji: '🌳', bg: 'bg-emerald-50', ring: 'ring-emerald-300' },
  umbrella: { emoji: '☂️', bg: 'bg-violet-50', ring: 'ring-violet-200' },
  van: { emoji: '🚐', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  watch: { emoji: '⌚', bg: 'bg-slate-100', ring: 'ring-slate-300' },
  xylophone: { emoji: '🎶', bg: 'bg-pink-50', ring: 'ring-pink-200' },
  yoyo: { emoji: '🪀', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  zebra: { emoji: '🦓', bg: 'bg-slate-100', ring: 'ring-slate-300' },
  banana: { emoji: '🍌', bg: 'bg-yellow-50', ring: 'ring-yellow-200' },
  carrot: { emoji: '🥕', bg: 'bg-orange-50', ring: 'ring-orange-200' },
  tomato: { emoji: '🍅', bg: 'bg-red-50', ring: 'ring-red-200' },
  broccoli: { emoji: '🥦', bg: 'bg-green-50', ring: 'ring-green-200' },
  potato: { emoji: '🥔', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  bird: { emoji: '🐦', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  car: { emoji: '🚗', bg: 'bg-red-50', ring: 'ring-red-200' },
  bus: { emoji: '🚌', bg: 'bg-yellow-50', ring: 'ring-yellow-300' },
  bicycle: { emoji: '🚲', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  train: { emoji: '🚂', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  chair: { emoji: '🪑', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  bed: { emoji: '🛏️', bg: 'bg-indigo-50', ring: 'ring-indigo-200' },
  cup: { emoji: '🥤', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  lamp: { emoji: '💡', bg: 'bg-yellow-50', ring: 'ring-yellow-200' },
  book: { emoji: '📖', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  bag: { emoji: '🎒', bg: 'bg-rose-50', ring: 'ring-rose-200' },
  eraser: { emoji: '🧽', bg: 'bg-pink-50', ring: 'ring-pink-200' },
  flower: { emoji: '🌸', bg: 'bg-pink-50', ring: 'ring-pink-200' },
  heart: { emoji: '💛', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  // Daily life & steps
  wash_hands: { emoji: '🧼', bg: 'bg-cyan-50', ring: 'ring-cyan-200' },
  step_tap: { emoji: '🚰', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  step_wet: { emoji: '💧', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  step_soap: { emoji: '🫧', bg: 'bg-cyan-50', ring: 'ring-cyan-200' },
  step_rub: { emoji: '🤲', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  step_rinse: { emoji: '🚿', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  step_towel: { emoji: '🧻', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  brush_teeth: { emoji: '🪥', bg: 'bg-teal-50', ring: 'ring-teal-200' },
  step_toothbrush: { emoji: '🪥', bg: 'bg-teal-50', ring: 'ring-teal-200' },
  step_paste: { emoji: '✨', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  step_brush: { emoji: '😁', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  step_rinse_mouth: { emoji: '💧', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  step_store_brush: { emoji: '🥛', bg: 'bg-slate-100', ring: 'ring-slate-300' },
  take_bath: { emoji: '🛁', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  step_warm_water: { emoji: '🌡️', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  step_shower: { emoji: '🚿', bg: 'bg-cyan-50', ring: 'ring-cyan-200' },
  wear_clothes: { emoji: '👕', bg: 'bg-indigo-50', ring: 'ring-indigo-200' },
  step_pick_clothes: { emoji: '🧺', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  step_shirt: { emoji: '👕', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  step_pants: { emoji: '👖', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  step_shoes: { emoji: '👟', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  eat_food: { emoji: '🍽️', bg: 'bg-orange-50', ring: 'ring-orange-200' },
  step_eat: { emoji: '🥣', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  money: { emoji: '💰', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  step_coin: { emoji: '🪙', bg: 'bg-yellow-50', ring: 'ring-yellow-300' },
  step_note: { emoji: '💵', bg: 'bg-green-50', ring: 'ring-green-200' },
  step_price: { emoji: '🏷️', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  step_wallet: { emoji: '👛', bg: 'bg-pink-50', ring: 'ring-pink-200' },
  clock: { emoji: '🕒', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  step_lunch: { emoji: '🥪', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  traffic_light: { emoji: '🚦', bg: 'bg-slate-100', ring: 'ring-slate-300' },
  signal_red: { emoji: '🛑', bg: 'bg-red-50', ring: 'ring-red-300' },
  signal_yellow: { emoji: '🟡', bg: 'bg-yellow-50', ring: 'ring-yellow-300' },
  signal_green: { emoji: '🟢', bg: 'bg-green-50', ring: 'ring-green-300' },
  step_crosswalk: { emoji: '🚶', bg: 'bg-sky-50', ring: 'ring-sky-200' },
  daily_routine: { emoji: '📅', bg: 'bg-violet-50', ring: 'ring-violet-200' },
  clean_room: { emoji: '🧹', bg: 'bg-emerald-50', ring: 'ring-emerald-200' },
  step_toys: { emoji: '🧸', bg: 'bg-amber-50', ring: 'ring-amber-200' },
  step_shelf: { emoji: '📚', bg: 'bg-blue-50', ring: 'ring-blue-200' },
  step_bin: { emoji: '🗑️', bg: 'bg-slate-100', ring: 'ring-slate-300' },
  step_tidy: { emoji: '🌟', bg: 'bg-yellow-50', ring: 'ring-yellow-300' },
  // Avatars
  owl: { emoji: '🦉', bg: 'bg-sky-100', ring: 'ring-sky-300' },
  bear: { emoji: '🐻', bg: 'bg-amber-100', ring: 'ring-amber-300' },
  bunny: { emoji: '🐰', bg: 'bg-pink-100', ring: 'ring-pink-300' },
  fox: { emoji: '🦊', bg: 'bg-orange-100', ring: 'ring-orange-300' },
  panda: { emoji: '🐼', bg: 'bg-emerald-100', ring: 'ring-emerald-300' },
};

export const VisualIllustration: React.FC<VisualIllustrationProps> = ({
  visualKey,
  size = 'lg',
  colourHex,
  label,
}) => {
  const sizeClass = SIZE_CLASSES[size];

  // Crisp Geometric Shapes SVG
  if (['circle', 'square', 'rectangle', 'triangle', 'star', 'oval'].includes(visualKey)) {
    return (
      <div
        className={`${sizeClass} rounded-3xl bg-violet-50 ring-4 ring-violet-200 flex items-center justify-center p-3 shadow-sm shrink-0`}
        role="img"
        aria-label={label || `${visualKey} shape`}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {visualKey === 'circle' && (
            <circle cx="50" cy="50" r="38" fill="#4A90E2" stroke="#1E40AF" strokeWidth="4" />
          )}
          {visualKey === 'square' && (
            <rect x="16" y="16" width="68" height="68" rx="6" fill="#58CC7A" stroke="#166534" strokeWidth="4" />
          )}
          {visualKey === 'rectangle' && (
            <rect x="8" y="26" width="84" height="48" rx="6" fill="#F59E0B" stroke="#92400E" strokeWidth="4" />
          )}
          {visualKey === 'triangle' && (
            <polygon points="50,12 88,84 12,84" fill="#EC4899" stroke="#9D174D" strokeWidth="4" strokeLinejoin="round" />
          )}
          {visualKey === 'star' && (
            <polygon
              points="50,10 61,36 90,39 68,58 75,86 50,71 25,86 32,58 10,39 39,36"
              fill="#FFD166"
              stroke="#B45309"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          )}
          {visualKey === 'oval' && (
            <ellipse cx="50" cy="50" rx="42" ry="27" fill="#8B5CF6" stroke="#5B21B6" strokeWidth="4" />
          )}
        </svg>
      </div>
    );
  }

  // Colour Swatch
  if (colourHex || ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'black', 'white'].includes(visualKey)) {
    const hexMap: Record<string, string> = {
      red: '#EF4444',
      blue: '#3B82F6',
      green: '#22C55E',
      yellow: '#FACC15',
      orange: '#F97316',
      purple: '#A855F7',
      black: '#1E293B',
      white: '#FFFFFF',
    };
    const fill = colourHex || hexMap[visualKey] || '#4A90E2';
    return (
      <div
        className={`${sizeClass} rounded-3xl border-4 border-slate-300 shadow-md flex items-center justify-center shrink-0`}
        style={{ backgroundColor: fill }}
        role="img"
        aria-label={label || `${visualKey} colour`}
      >
        <div className="w-1/3 h-1/3 rounded-full bg-white/30 backdrop-blur-xs" />
      </div>
    );
  }

  const item = EMOJI_AND_BG[visualKey] || {
    emoji: '🌟',
    bg: 'bg-sky-50',
    ring: 'ring-sky-200',
  };

  const textSize =
    size === 'sm'
      ? 'text-2xl'
      : size === 'md'
        ? 'text-4xl'
        : size === 'lg'
          ? 'text-5xl'
          : 'text-7xl';

  return (
    <div
      className={`${sizeClass} ${item.bg} ring-4 ${item.ring} rounded-3xl flex items-center justify-center shadow-sm shrink-0 select-none`}
      role="img"
      aria-label={label || visualKey.replace(/_/g, ' ')}
    >
      <span className={textSize} aria-hidden="true">
        {item.emoji}
      </span>
    </div>
  );
};
