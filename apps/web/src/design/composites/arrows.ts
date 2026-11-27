// The arrow keys of a group that chooses one item among a few (Segmented: a group of toggles; Tabs: a tablist): an arrow
// moves to the next or previous item that is not disabled (round the ends), Home and End to the first and last; the
// item reached is chosen (the parent's onChange) and takes the focus. Only the chosen item is in the Tab order.
import type { KeyboardEvent } from 'react';

const STEP: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * The index a key moves to from `from` among items (`disabled[i]`), or null: another key, nothing to move to.
 * `horizontal`: only Left and Right move (a row of tabs); otherwise Up and Down too (Segmented).
 */
export function arrowIndex(key: string, from: number, disabled: readonly boolean[], horizontal = false): number | null {
  const n = disabled.length,
    open = (i: number) => !disabled[i];
  if (key === 'Home' || key === 'End') {
    const order = [...disabled.keys()];
    const i = (key === 'Home' ? order : order.reverse()).find(open);
    return i === undefined || i === from ? null : i;
  }
  const step = horizontal && (key === 'ArrowUp' || key === 'ArrowDown') ? undefined : STEP[key];
  if (!step || !n) return null;
  const start = from < 0 ? (step > 0 ? n - 1 : 0) : from; // nothing chosen yet: from the first, or the last
  for (let k = 1; k <= n; k++) {
    const i = (((start + step * k) % n) + n) % n;
    if (open(i)) return i === from ? null : i;
  }
  return null;
}

/** The roving tab stop: the chosen item, or the first one not disabled when none is chosen. */
export const tabStop = (chosen: number, disabled: readonly boolean[]) =>
  chosen >= 0 && !disabled[chosen] ? chosen : disabled.findIndex(d => !d);

/** Handles a key on the group: chooses the item reached (`choose(i)`) and focuses its element (`selector`). */
export function onArrowKey(
  e: KeyboardEvent<HTMLElement>,
  selector: string,
  from: number,
  disabled: readonly boolean[],
  choose: (i: number) => void,
  horizontal = false,
) {
  const i = arrowIndex(e.key, from, disabled, horizontal);
  if (i === null) return;
  e.preventDefault();
  choose(i);
  e.currentTarget.querySelectorAll<HTMLElement>(selector)[i]?.focus();
}
