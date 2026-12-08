// A trump of the Tarot (atout): a white card with an inner white border, the picture inside (an image the host chose
// among the players' creations, or by default a coloured background with an emoji), the number in the top-left and
// bottom-right corners on a white box whose free corner is rounded and whose edges flow into the border with small
// concave curves. The table's pictures of the trumps come from TrumpArtContext (CardsStage gives them:
// features/cards/look.ts). An animated picture is drawn twice, its first frame still under it (`art-still`), the
// animation above (`art-move`): faces.css shows the animation only where the eye is (on the trick, hovered in the
// hand, in the app).
import { createContext, useId, type ReactNode } from 'react';
import type { CardPicture } from '@slopesque/shared';
import { cls } from '../../../design';
import { ArtImage } from './ArtImage';
import { CORNER_BOX, CORNER_TEXT, INSET as I, TRUMP_EMOJI, trumpColors, trumpLabel } from './trumps';
const IW = 60 - 2 * I,
  IH = 84 - 2 * I;

/** The room's pictures of the trumps (« 0 » the Excuse … « 21 »), their address. */
export const TrumpArtContext = createContext<Record<string, CardPicture>>({});

/** A trump (1 … 21) or the Excuse (0): its picture (an image, or the default dressing) inside a white inner border. */
export function TrumpCard({
  n,
  art,
  picture,
  className,
}: {
  n: number;
  art?: CardPicture;
  /** Its picture drawn another way (the app's framing), in its place. */
  picture?: ReactNode;
  className?: string;
}) {
  const id = useId().replace(/[^\w-]/g, ''), // this card's clip and gradient: ids unique in the page
    [from, to] = trumpColors(n);
  const corner = (
    <>
      <path className="tbox" d={CORNER_BOX} />
      <text className="tv" x={CORNER_TEXT.x} y={CORNER_TEXT.y} textAnchor="middle">
        {trumpLabel(n)}
      </text>
    </>
  );
  return (
    <svg
      className={cls('card-svg trump', n === 0 && 'excuse', (!!art || !!picture) && 'has-art', className)}
      viewBox="0 0 60 84"
      role="img"
      aria-label={n === 0 ? "L'Excuse" : `Atout ${n}`}
    >
      <defs>
        <clipPath id={`${id}-clip`}>
          <rect x={I} y={I} width={IW} height={IH} rx="4.5" />
        </clipPath>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect className="tbg" x=".75" y=".75" width="58.5" height="82.5" rx="7" />
      <g clipPath={`url(#${id}-clip)`}>
        {picture ? (
          picture
        ) : art ? (
          <ArtImage art={art} x={I} y={I} w={IW} h={IH} />
        ) : (
          <>
            <rect x={I} y={I} width={IW} height={IH} fill={`url(#${id}-bg)`} />
            <text x="30" y="45" className="temoji" textAnchor="middle">
              {TRUMP_EMOJI[n]}
            </text>
          </>
        )}
      </g>
      <rect className="tline" x={I} y={I} width={IW} height={IH} rx="4.5" />
      <g className="corner-top">{corner}</g>
      <g className="corner-bottom" transform="rotate(180 30 42)">
        {corner}
      </g>
    </svg>
  );
}
