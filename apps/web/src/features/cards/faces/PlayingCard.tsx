// A card in SVG (viewBox 60 × 84), the same for every game: a small rounded rectangle; at the top, the value on the
// left and the suit (emoji) on the right; the same at the bottom, turned upside down (readable either way); a big suit
// in the middle. Its back: the one the host chose for the table (a player's picture, Paquets de cartes: its white edge
// or not, mirrored or not; animated, its first frame under « réduire les animations ») or the Classique one: blue, a
// frame and crossed lines. Their look: cards.css (.card-svg, .cbg, .cv…), a light
// face in both themes. A game's own card (the Tarot's trumps…) lives with the game.
import { useId, type ReactNode } from 'react';
import type { RoomDeckView } from '@slopesque/shared';
import { cls } from '../../../design';
import { useTableLook } from '../look';
import { ArtImage } from './ArtImage';
import { isRed, SUIT_EMOJI, type Suit } from '../model';

interface PlayingCardProps {
  /** What the corners say: « 7 », « D », « 10 »… */
  value: string;
  suit: Suit;
  /** Its name, said to screen readers: « Dame de cœur ». */
  label: string;
  /** `small` (the rules' examples)… */
  className?: string;
}

export function PlayingCard({ value, suit, label, className }: PlayingCardProps) {
  const corner = (
    <>
      <text x="6" y="17" className="cv">
        {value}
      </text>
      <text x="54" y="16" className="cs" textAnchor="end">
        {SUIT_EMOJI[suit]}
      </text>
    </>
  );
  return (
    <svg
      className={cls('card-svg', isRed(suit) ? 'red' : 'black', className)}
      viewBox="0 0 60 84"
      role="img"
      aria-label={label}
    >
      <rect className="cbg" x=".75" y=".75" width="58.5" height="82.5" rx="7" />
      <g className="corner-top">{corner}</g>
      <g className="corner-bottom" transform="rotate(180 30 42)">
        {corner}
      </g>
      <text x="30" y="49" className="cc" textAnchor="middle">
        {SUIT_EMOJI[suit]}
      </text>
    </svg>
  );
}

/** A card face down (`mini`: the count of a seat's cards): the table's back. */
export const CardBack = ({ className }: { className?: string }) => (
  <BackFace back={useTableLook().back} className={className} />
);

/** A back: a player's (its picture over the whole card, rounded as a card; with its white edge, which covers its
 *  border, it reads as a card on any felt; mirrored, its top half turned over at the bottom: the same both ways, as a
 *  real back), or the Classique one (null). */
export function BackFace({
  back,
  picture,
  className,
}: {
  back: Pick<RoomDeckView, 'bordered' | 'mirrored' | 'cards'> | null;
  /** Its picture drawn another way (the app's framing): over the whole card, as the stored one. */
  picture?: ReactNode;
  className?: string;
}) {
  const uid = useId().replace(/[^\w-]/g, '');
  const art = back?.cards['0'];
  if (!back || (!art && !picture))
    return (
      <svg className={cls('card-svg back', className)} viewBox="0 0 60 84" aria-hidden="true">
        <rect className="cbk" x=".75" y=".75" width="58.5" height="82.5" rx="7" />
        <rect className="cbk-in" x="6" y="6" width="48" height="72" rx="4" />
        <path className="cbk-l" d="M6 6L54 78M54 6L6 78M30 6V78M6 42H54" />
      </svg>
    );
  const pad = back.bordered ? 3.2 : 0.75,
    w = 60 - 2 * pad,
    h = 84 - 2 * pad;
  const img = picture ?? (art && <ArtImage art={art} x={0} y={0} w={60} h={84} />);
  return (
    <svg className={cls('card-svg back has-art', className)} viewBox="0 0 60 84" aria-hidden="true">
      <defs>
        <clipPath id={`${uid}-c`}>
          <rect x={pad} y={pad} width={w} height={h} rx={back.bordered ? 4.5 : 7} />
        </clipPath>
        <clipPath id={`${uid}-h`}>
          <rect x="0" y="0" width="60" height="42" />
        </clipPath>
      </defs>
      <rect className="cbk-paper" x=".75" y=".75" width="58.5" height="82.5" rx="7" />
      <g clipPath={`url(#${uid}-c)`}>
        {back.mirrored ? (
          <>
            <g clipPath={`url(#${uid}-h)`}>{img}</g>
            <g transform="rotate(180 30 42)" clipPath={`url(#${uid}-h)`}>
              {img}
            </g>
          </>
        ) : (
          img
        )}
      </g>
      <rect className="cbk-edge" x=".75" y=".75" width="58.5" height="82.5" rx="7" />
    </svg>
  );
}

/** A row of cards in the rules' text. */
export const RuleCards = ({ children }: { children: ReactNode }) => <span className="rule-cards">{children}</span>;
