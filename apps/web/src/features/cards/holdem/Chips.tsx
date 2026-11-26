// The Hold'em's chips and cards: a chip seen from above (its colour, the marks on its edge, its value), a pile of one
// value (the chips on top of each other, the count beyond), an amount in piles side by side (a bet, the pot), the
// icon of a bank, the crown of the biggest bank, a card. Their look: holdem.css.
import { memo, type CSSProperties } from 'react';
import { Holdem as H } from '@slopesque/engines';
import { cls } from '../../../design';
import { PlayingCard } from '../PlayingCard';
import { chipLabel, chipLook, pileOf } from './model';

export const ChipSvg = memo(function ChipSvg({ v }: { v: number }) {
  const k = chipLook(v);
  return (
    <svg className={`chip-svg chip-${k.name}`} viewBox="0 0 24 24" aria-hidden="true">
      <circle className="chip-body" cx="12" cy="12" r="11.3" strokeWidth=".7" />
      <circle className="chip-marks" cx="12" cy="12" r="9.6" strokeWidth="2.6" strokeDasharray="3.2 4.34" />
      <circle className="chip-core" cx="12" cy="12" r="6.4" strokeWidth=".8" />
      <text x="12" y="14.4" textAnchor="middle" className="chip-v">
        {chipLabel(v)}
      </text>
    </svg>
  );
});

/** A pile of one value: up to `max` chips drawn on top of each other, the count beyond. */
export function ChipPile({ v, n, max = 8 }: { v: number; n: number; max?: number }) {
  const { shown, more, title } = pileOf(v, n, max);
  return (
    <span className="hd-pile" style={{ '--n': shown } as CSSProperties} title={title}>
      {Array.from({ length: shown }, (_, k) => (
        <i key={k} style={{ '--k': k } as CSSProperties}>
          <ChipSvg v={v} />
        </i>
      ))}
      {more && <small>{more}</small>}
    </span>
  );
}

/** An amount in chips, piles side by side (a bet, the pot; `chips`: as they were clicked). Nothing for 0. */
export function Chips({
  amount,
  className,
  chips,
}: {
  amount: number;
  className?: string;
  chips?: [number, number][];
}) {
  if (amount <= 0) return null;
  return (
    <span className={cls('hd-chips', className)}>
      {(chips ?? H.chipsOf(amount)).map(([v, n]) => (
        <ChipPile key={v} v={v} n={n} max={6} />
      ))}
    </span>
  );
}

/** A pile of chips (a bank), seen from the side: black, red, white. */
const BANDS = [
  { tone: 'noir', y: 11.4 },
  { tone: 'rouge', y: 7.9 },
  { tone: 'blanc', y: 4.4 },
];
export const PileIcon = () => (
  <svg className="pile-ico" viewBox="0 0 16 16" aria-hidden="true">
    {BANDS.map(b => (
      <g key={b.y} className={`chip-${b.tone}`}>
        <rect className="band-body" x="1.5" y={b.y} width="13" height="3.3" rx="1.6" strokeWidth=".6" />
        <path
          className="band-marks"
          d={`M5 ${b.y + 0.5}v2.3M8 ${b.y + 0.5}v2.3M11 ${b.y + 0.5}v2.3`}
          strokeWidth=".9"
        />
      </g>
    ))}
  </svg>
);

/** The crown of the biggest bank. */
export const Crown = () => (
  <span className="seat-crown" role="img" aria-label="La plus grosse banque" title="La plus grosse banque">
    👑
  </span>
);

/** A card of the Hold'em (52 cards, the Ace high). */
export const HoldemCard = memo(
  function HoldemCard({ card, className }: { card: H.HCard; className?: string }) {
    return <PlayingCard value={H.rankLabel(card.r)} suit={card.s} label={H.cardName(card)} className={className} />;
  },
  (a, b) => a.card.id === b.card.id && a.className === b.className,
);
