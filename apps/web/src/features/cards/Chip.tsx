// A chip of the card table seen from above (ChipFace): its colour, the marks on its edge, its value in the middle —
// the Hold'em's piles, bank and rules, the Coinche's bid chips. `big`: a wider middle and thinner marks, for a value
// of three digits on a button (ChipToggle). Their look: chips.css.
import { memo } from 'react';
import { cls } from '../../design';
import type { ChipTone } from './model';

const SMALL = { marks: 9.6, width: 2.6, dash: '3.2 4.34', core: 6.4, y: 14.4 };
const BIG = { marks: 10.4, width: 1.5, dash: '3.4 4.77', core: 9, y: 14.6 };

export const ChipFace = memo(function ChipFace({
  tone,
  label,
  big = false,
}: {
  tone: ChipTone;
  /** What the chip says (« 25 », « 1k », « 100 »); none: a plain chip. */
  label?: string;
  big?: boolean;
}) {
  const k = big ? BIG : SMALL;
  return (
    <svg className={cls('chip-svg', `chip-${tone}`, big && 'big')} viewBox="0 0 24 24" aria-hidden="true">
      <circle className="chip-body" cx="12" cy="12" r="11.3" strokeWidth=".7" />
      <circle className="chip-marks" cx="12" cy="12" r={k.marks} strokeWidth={k.width} strokeDasharray={k.dash} />
      <circle className="chip-core" cx="12" cy="12" r={k.core} strokeWidth=".8" />
      {label !== undefined && (
        <text x="12" y={k.y} textAnchor="middle" className="chip-v">
          {label}
        </text>
      )}
    </svg>
  );
});
