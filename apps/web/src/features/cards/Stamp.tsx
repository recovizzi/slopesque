// An ink stamp pressed on a card of the table (a ChoiceCard): `round`, a seal with its word in the middle (« DEAL »: a
// contract taken), or `band`, a frame laid across the card's width (« CANCEL »: no longer available). Red ink with a
// rough edge (an SVG filter), slightly turned; it is pressed when it appears (a short scale down and settle), still
// with `prefers-reduced-motion`. Decoration only (aria-hidden): the card's name says its state. Look: stamp.css.
import { useId } from 'react';
import { cls } from '../../design';

export function Stamp({ word, shape }: { word: string; shape: 'round' | 'band' }) {
  const ink = `stamp-ink-${useId().replace(/[^\w-]/g, '')}`;
  const rough = (
    <filter id={ink} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="grain" />
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.8" />
    </filter>
  );
  return (
    <span className={cls('stamp', `stamp-${shape}`)} aria-hidden="true">
      {shape === 'round' ? (
        <svg viewBox="0 0 64 64">
          {rough}
          <g filter={`url(#${ink})`}>
            <circle cx="32" cy="32" r="29" className="stamp-line" strokeWidth="3.4" />
            <circle cx="32" cy="32" r="23.5" className="stamp-line" strokeWidth="1.2" />
            <text x="32" y="37.5" textAnchor="middle" className="stamp-word">
              {word}
            </text>
            <text x="32" y="20" textAnchor="middle" className="stamp-star">
              ★
            </text>
            <text x="32" y="53" textAnchor="middle" className="stamp-star">
              ★
            </text>
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 120 30">
          {rough}
          <g filter={`url(#${ink})`}>
            <rect x="2" y="2" width="116" height="26" rx="3" className="stamp-line" strokeWidth="2.6" />
            <text x="60" y="21" textAnchor="middle" className="stamp-word">
              {word}
            </text>
          </g>
        </svg>
      )}
    </span>
  );
}
