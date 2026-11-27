// An announcement over the stage, said a moment (it pops up, then fades: `ann-pop`): « Fin des enchères — Léa prend —
// Garde », « Tapis — Max — 1 200 ». Where it stands and when it goes is the stage's (the card table's `.announce-layer`
// shows each one, a new element each time so that its animation replays).
// Props: `kicker` (the small line above: « Fin des enchères »), `children` (the main line, and anything else: cards,
// another small line), `highlight` (the gold pill under it: « Garde », « Belote ! »), `still` (no animation: shown as
// it stands, the ?kit page), `className` (the e2e's marks: `take`, `hd-win`…), the other attributes go to the <div>.
// CSS custom properties (set on the feature's own class): --announce-bg (the dark veil), --announce-mark-bg and
// --announce-mark-ink (the pill), --announce-size (the main line's text), --announce-gap, --announce-pad,
// --announce-shadow, --announce-time (how long it is shown, 2s).
// Historical classes, kept (the e2e read them): `.announce-box` (its root), `.ann-bid` (the pill).
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';

export type AnnounceProps = ComponentProps<'div'> & {
  kicker?: ReactNode;
  highlight?: ReactNode;
  still?: boolean;
};

export function Announce({ kicker, highlight, still, className, children, ...rest }: AnnounceProps) {
  return (
    <div className={cls('announce-box', still && 'is-still', className)} {...rest}>
      {kicker !== undefined && <small>{kicker}</small>}
      {children}
      {highlight !== undefined && <span className="ann-bid">{highlight}</span>}
    </div>
  );
}
