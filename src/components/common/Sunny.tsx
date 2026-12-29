import React from 'react';

/** Sunny, the BrightSteps guide. */
export const Sunny: React.FC<{ className?: string; happy?: boolean }> = ({
  className = 'w-16 h-16',
  happy = false,
}) => (
  <svg viewBox="0 0 100 100" className={`${className} shrink-0`} aria-hidden="true">
    <g fill="#FF9F1C">
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d="M44 14 50 2l6 12z" transform={`rotate(${i * 36} 50 50)`} />
      ))}
    </g>
    <circle cx="50" cy="50" r="33" fill="#FFC233" />
    <circle cx="33" cy="57" r="5.5" fill="#FF9F6B" opacity=".8" />
    <circle cx="67" cy="57" r="5.5" fill="#FF9F6B" opacity=".8" />
    {happy ? (
      <path
        d="M34 46q5-7 10 0M56 46q5-7 10 0"
        fill="none"
        stroke="#151E47"
        strokeWidth="4"
        strokeLinecap="round"
      />
    ) : (
      <g>
        <circle cx="39" cy="45" r="4.6" fill="#151E47" />
        <circle cx="61" cy="45" r="4.6" fill="#151E47" />
        <circle cx="40.600" cy="43.400" r="1.500" fill="#fff" />
        <circle cx="62.600" cy="43.400" r="1.500" fill="#fff" />
      </g>
    )}
    <path
      d={happy ? 'M37 56h26a13 13 0 0 1-26 0z' : 'M38 58q12 11 24 0'}
      fill={happy ? '#151E47' : 'none'}
      stroke="#151E47"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
