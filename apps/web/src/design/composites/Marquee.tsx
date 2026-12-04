// A row that scrolls on forever (openspec add-decks-app, « Rangée qui défile sans fin »): the 22 trumps of a set in
// a drop-down list. `run="hover"` (the default): the row doubled (`.marquee-track`: two `.marquee-row`, the copy
// `aria-hidden` and inert), moved by translateX(-50%) in a loop (`duration` seconds a turn), paused except while the
// pointer is over the marquee or over its direct parent (`:hover > .marquee`: a list's option), stopped where it is
// when the pointer leaves; never started by the focus. Each half ends with the same gap, so the loop has no jump;
// only transform moves. Its edges faded (a mask). Under `prefers-reduced-motion: reduce`: one row, no copy, that one
// scrolls oneself — a horizontal ScrollArea (a <div>: never inside a button then). `run="off"`: one row, clipped,
// the edges faded (a button's face). Phrasing content (spans) otherwise: it may sit in a button.
//   children   the items (each one a flex item of the row: give them their size, `flex: none`)
//   run        `hover` or `off`
//   duration   one turn, in seconds (24)
//   className  on the root (its width: the root fills its line, `min-width: 0`)
// Sheet: marquee.css; its custom properties --marquee-gap (between the items: --space-2), --marquee-fade (the faded
// edges' width: 5%), --marquee-time (one turn: set by `duration`), --marquee-mask (the mask's ink: only its alpha
// counts).
import type { ReactNode } from 'react';
import { cls, cssVars } from '../cls';
import { useMedia } from '../hooks';
import { ScrollArea } from './ScrollArea';

export interface MarqueeProps {
  children: ReactNode;
  run?: 'hover' | 'off';
  duration?: number;
  className?: string;
}

export function Marquee({ children, run = 'hover', duration = 24, className }: MarqueeProps) {
  const still = useMedia('(prefers-reduced-motion: reduce)');
  if (run === 'hover' && still)
    return (
      <ScrollArea
        orientation="horizontal"
        className={cls('marquee', 'is-still', className)}
        viewClassName="marquee-row"
      >
        {children}
      </ScrollArea>
    );
  const loop = run === 'hover';
  return (
    <span
      className={cls('marquee', loop ? 'is-loop' : 'is-off', className)}
      style={loop ? cssVars({ 'marquee-time': `${duration}s` }) : undefined}
    >
      <span className="marquee-track">
        <span className="marquee-row">{children}</span>
        {loop && (
          <span className="marquee-row" aria-hidden="true" inert>
            {children}
          </span>
        )}
      </span>
    </span>
  );
}
