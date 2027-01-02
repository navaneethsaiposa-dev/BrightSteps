import React from 'react';
import { PHOTOS } from '../../data/photos';
import { PICTURES } from '../../data/pictures';
import { pictureLabel } from '../../i18n';
import { useLanguage } from '../../i18n/useLanguage';

interface VisualIllustrationProps {
  visualKey: string;
  size?: 'sm' | 'md' | 'tile' | 'lg' | 'xl' | 'stage';
  colourHex?: string;
  label?: string;
}

const SIZE_CLASSES = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  tile: 'w-[5.5rem] h-[5.5rem] sm:w-[6.5rem] sm:h-[6.5rem]',
  lg: 'w-28 h-28',
  xl: 'w-44 h-44 sm:w-56 sm:h-56',
  stage: 'w-56 h-56 sm:w-64 sm:h-64',
};

/** A real photo. Decorative unless labelled, because the name is always written next to it. */
const Photo: React.FC<{ name: string; className: string; label?: string }> = ({ name, className, label = '' }) => (
  <img src={`/photos/${name}.webp`} alt={label} draggable={false} className={`${className} shrink-0 object-cover select-none`} />
);

export const VisualIllustration: React.FC<VisualIllustrationProps> = ({
  visualKey,
  size = 'lg',
  colourHex,
  label,
}) => {
  const { lang } = useLanguage();
  const sizeClass = SIZE_CLASSES[size];

  // Crisp Geometric Shapes SVG
  if (['circle', 'square', 'rectangle', 'triangle', 'star', 'oval'].includes(visualKey)) {
    return (
      <div
        className={`${sizeClass} rounded-3xl bg-slate-50 flex items-center justify-center shrink-0`}
        role="img"
        aria-label={label || pictureLabel('shape', visualKey, lang)}
      >
        <svg viewBox="0 0 100 100" className="w-[80%] h-[80%]">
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
        className={`${sizeClass} rounded-3xl border-4 border-slate-500 shrink-0`}
        style={{ backgroundColor: fill }}
        role="img"
        aria-label={label || pictureLabel('colour', visualKey, lang)}
      >
      </div>
    );
  }

  if (PHOTOS.has(visualKey)) return <Photo name={visualKey} className={`${sizeClass} rounded-3xl`} label={label} />;

  const body = PICTURES[visualKey] || PICTURES.ui_star;
  return (
    <div
      className={`${sizeClass} rounded-3xl bg-slate-50 flex items-center justify-center shrink-0 select-none`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <svg viewBox="0 0 32 32" className="w-[76%] h-[76%]" dangerouslySetInnerHTML={{ __html: body }} />
    </div>
  );
};

/** Corners that point out what to look at. */
export const FocusFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="focus-frame">
    {children}
    <i />
    <i />
    <i />
    <i />
  </div>
);

/** A small picture. `drawn` keeps it an icon even where a photo exists, as on the subject planets. */
export const Picture: React.FC<{ name: string; className?: string; label?: string; drawn?: boolean }> = ({
  name,
  className = 'w-8 h-8',
  label,
  drawn = false,
}) => PHOTOS.has(name) && !drawn ? (
  <Photo name={name} className={`${className} rounded-[22%]`} label={label} />
) : (
  <svg
    viewBox="0 0 32 32"
    className={`${className} shrink-0`}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    dangerouslySetInnerHTML={{ __html: PICTURES[name] || PICTURES.ui_star }}
  />
);
