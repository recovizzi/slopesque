// The card table's toggles, drawn as its pieces (a bid, a trump, an all-or-nothing): a chip (ChipToggle: a value), a
// stack of chips with a word on it (ChipStackToggle: « Capot »), a card (TrumpToggle: a suit, « sans atout » with its
// four corners empty, « tout atout » with a suit in each corner). Each one is a real button (Pressable) with
// `aria-pressed` and a French name (`label`: « 100 points », « Atout cœur »), at least 24 × 24 px; chosen, it rises,
// is ringed and marked (✓), not only coloured. Their look: table-toggles.css (chips: chips.css; cards: faces.css).
import type { ReactNode } from 'react';
import { Pressable, cls, type PressableProps } from '../../design';
import { ChipFace } from './Chip';
import { isRed, SUIT_EMOJI, type ChipTone, type Suit, type TrumpKind } from './model';

export type TableToggleProps = Omit<PressableProps, 'aria-pressed' | 'aria-label' | 'children'> & {
  /** Chosen: `aria-pressed`, a ring, a lift and a mark. */
  pressed: boolean;
  /** Its name for a screen reader, in French: « 100 points », « Capot », « Atout cœur ». */
  label: string;
};

interface ToggleLook {
  /** Its shape's class: `toggle-chip`, `toggle-stack`, `toggle-trump`. */
  kind: string;
  children: ReactNode;
}

/** The mark of a chosen toggle: a ✓ in a disc, at its top right (shown by the stylesheet when pressed). */
const Mark = () => (
  <span className="table-toggle-mark" aria-hidden="true">
    <svg viewBox="0 0 12 12">
      <path d="M3 6.3l2 2 4-4.6" />
    </svg>
  </span>
);

function Toggle({ kind, pressed, label, className, children, ...rest }: TableToggleProps & ToggleLook) {
  return (
    <Pressable className={cls('table-toggle', kind, className)} aria-pressed={pressed} aria-label={label} {...rest}>
      {children}
      <Mark />
    </Pressable>
  );
}

/** A chip to choose a value (a bid, an amount): its colour, its value written in the middle. */
export const ChipToggle = ({ tone, value, ...rest }: TableToggleProps & { tone: ChipTone; value: string }) => (
  <Toggle kind="toggle-chip" {...rest}>
    <ChipFace tone={tone} label={value} big />
  </Toggle>
);

const BANDS = [22.4, 18, 13.6, 9.2, 4.8];
/** A stack of chips seen from the side, a word written on it (« Capot », all the tricks; an all-in). */
export const ChipStackToggle = ({
  tone = 'jaune',
  word,
  ...rest
}: TableToggleProps & { tone?: ChipTone; word: string }) => (
  <Toggle kind="toggle-stack" {...rest}>
    <svg className={`chip-stack chip-${tone}`} viewBox="0 0 40 28" aria-hidden="true">
      {BANDS.map(y => (
        <g key={y}>
          <rect className="band-body" x="2" y={y} width="36" height="4.4" rx="2.2" strokeWidth=".6" />
          <path className="band-marks" d={`M9 ${y + 0.6}v3.2M20 ${y + 0.6}v3.2M31 ${y + 0.6}v3.2`} strokeWidth="1.6" />
        </g>
      ))}
    </svg>
    <span className="toggle-stack-word">{word}</span>
  </Toggle>
);

/** The suits in the corners of « tout atout »: top left, top right, bottom left, bottom right. */
const CORNERS: [Suit, number, number][] = [
  ['S', 13, 17],
  ['H', 47, 17],
  ['D', 13, 77],
  ['C', 47, 77],
];
/** A trump as a card: a suit (in two corners and in the middle), « SA » with its four corners empty, « TA » with a
 *  suit in each corner. */
export function TrumpFace({ trump }: { trump: TrumpKind }) {
  const suit = trump === 'SA' || trump === 'TA' ? null : trump;
  const corner = suit && (
    <text x="11" y="17" className="toggle-trump-corner" textAnchor="middle">
      {SUIT_EMOJI[suit]}
    </text>
  );
  return (
    <svg
      className={cls('card-svg toggle-trump-face', suit ? (isRed(suit) ? 'red' : 'black') : trump.toLowerCase())}
      viewBox="0 0 60 84"
      aria-hidden="true"
    >
      <rect className="cbg" x=".75" y=".75" width="58.5" height="82.5" rx="7" />
      {suit ? (
        <>
          {corner}
          <g transform="rotate(180 30 42)">{corner}</g>
          <text x="30" y="43" className="cc" textAnchor="middle">
            {SUIT_EMOJI[suit]}
          </text>
        </>
      ) : (
        <>
          {trump === 'TA' &&
            CORNERS.map(([s, x, y]) => (
              <text key={s} x={x} y={y} className="toggle-trump-corner" textAnchor="middle">
                {SUIT_EMOJI[s]}
              </text>
            ))}
          <text x="30" y="49" className="toggle-trump-word" textAnchor="middle">
            {trump}
          </text>
        </>
      )}
    </svg>
  );
}

/** A card to choose a trump: a suit, « sans atout », « tout atout ». */
export const TrumpToggle = ({ trump, ...rest }: TableToggleProps & { trump: TrumpKind }) => (
  <Toggle kind="toggle-trump" {...rest}>
    <TrumpFace trump={trump} />
  </Toggle>
);
