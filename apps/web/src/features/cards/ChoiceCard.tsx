// A choice drawn as a card of the table (the Tarot's contracts): a real button (Pressable) shaped as a playing card,
// in a small hand (ChoiceHand: a fan, dealt in when `arriving`). Two layouts: `full`, its name at the top and its
// details as a short list of points (an icon and a few words each, never a sentence); `compact`, its name in the top
// left corner and one figure (`corner`) in the bottom right one, like a card's indices, the details on half-cards that
// slide out from under it while it is hovered or focused (the first card's to the right, the last one's to the left:
// they stay on the stage). Taken (`dealt`): raised, a red « DEAL » seal; no longer available (`cancelled`): greyed,
// settled lower, « CANCEL » across it (over the DEAL), and nothing happens on hover. Its accessible name (`label`) says
// it all: its state and every detail, shown or not. At least 24 × 24 px; its focus ring visible. Look: choice-card.css
// (stamps: Stamp.tsx).
import type { ReactNode } from 'react';
import { cls, cssVars, Pressable, type PressableProps } from '../../design';
import { Stamp } from './Stamp';

/** A detail of a choice: an icon (a chip, a small drawing) and a few words, or one of them. */
export interface ChoiceDetail {
  id: string;
  icon?: ReactNode;
  text?: ReactNode;
}

export type ChoiceCardProps = Omit<PressableProps, 'children' | 'aria-label' | 'title'> & {
  /** Its name (« Garde sans »): at its top (`full`) or in its top left corner (`compact`). */
  name: string;
  /** Its name for a screen reader, in French: its state and all its details. */
  label: string;
  /** Its tooltip (a longer line). */
  tip?: string;
  /** Its details: listed on the card (`full`), or on half-cards out on hover and focus (`compact`). */
  details: ChoiceDetail[];
  layout?: 'full' | 'compact';
  /** `compact`: the figure in its bottom right corner (« 51 pts »). */
  corner?: string;
  /** Taken: the DEAL seal. */
  dealt?: boolean;
  /** No longer available: greyed, lower, CANCEL across. */
  cancelled?: boolean;
  /** Just chosen: a short pop toward the table, before the choice is sent. */
  playing?: boolean;
  /** Its place in its hand (its tilt, its delay when dealt in). */
  at: { i: number; n: number };
};

const Detail = ({ d }: { d: ChoiceDetail }) => (
  <>
    {d.icon}
    {d.text !== undefined && <span>{d.text}</span>}
  </>
);

export function ChoiceCard({
  name,
  label,
  tip,
  details,
  layout = 'full',
  corner,
  dealt,
  cancelled,
  playing,
  at,
  className,
  ...rest
}: ChoiceCardProps) {
  const off = at.i - (at.n - 1) / 2; // from the middle of the hand
  return (
    <Pressable
      className={cls(
        'choice-card',
        `is-${layout}`,
        dealt && 'is-dealt',
        cancelled && 'is-cancelled',
        playing && 'is-playing',
        className,
      )}
      aria-label={label}
      title={tip}
      style={cssVars({ i: at.i, tilt: off, drop: Math.abs(off) })}
      {...rest}
    >
      {/* a button holds phrasing content only: spans; its name (`label`) says all of it */}
      {layout === 'compact' && !cancelled && (
        <span className="choice-details" aria-hidden="true">
          {details.map((d, k) => (
            <span key={d.id} className="choice-detail" style={cssVars({ k })}>
              <Detail d={d} />
            </span>
          ))}
        </span>
      )}
      <span className="choice-card-face" aria-hidden="true">
        <span className="choice-card-name">{name}</span>
        {layout === 'full' ? (
          <span className="choice-card-points">
            {details.map(d => (
              <span key={d.id} className={`choice-point choice-${d.id}`}>
                <Detail d={d} />
              </span>
            ))}
          </span>
        ) : (
          <span className="choice-card-corner">{corner}</span>
        )}
      </span>
      {dealt && <Stamp word="DEAL" shape="round" />}
      {cancelled && <Stamp word="CANCEL" shape="band" />}
    </Pressable>
  );
}

/** A small hand of ChoiceCards, in a row (a fan), a group named `label`; `arriving`: dealt in, one after the other. */
export const ChoiceHand = ({
  label,
  arriving,
  children,
}: {
  label: string;
  arriving?: boolean;
  children: ReactNode;
}) => (
  <div role="group" aria-label={label} className={cls('choice-hand', arriving && 'is-arriving')}>
    {children}
  </div>
);
