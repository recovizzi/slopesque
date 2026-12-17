// The bindings the lab shows (its « Reliure » and « Couverture » switches, `?binding=` and `?finish=`): hard, stapled
// or perfect bound, a soft cover in either finish (their look's values are the preset's `softCover`, the staples',
// the perfect bound block's). A perfect bound sample has at least the pages a glued spine holds.
import { PERFECT_MIN_PAGES } from '@slopesque/book';
import type { EngineBinding } from '@slopesque/book-reader';

export type LabKind = EngineBinding['kind'];
export type LabFinish = 'print' | 'paper';

export const KIND_LABEL: Readonly<Record<LabKind, string>> = {
  hardcover: 'Relié',
  softcover: 'Non relié (agrafé)',
  perfectbound: 'Dos carré collé',
};
export const FINISH_LABEL: Readonly<Record<LabFinish, string>> = { print: 'Impression', paper: 'Papier' };

/** The pages of the perfect bound sample when fewer were asked. */
export const PERFECT_SAMPLE_PAGES = 48;

/** A binding of a kind and a finish (a hard cover has none). */
export function bindingOf(kind: LabKind, finish: LabFinish): EngineBinding {
  if (kind === 'hardcover') return { kind };
  return { kind, finish };
}

/** The binding the address asks: `?binding=hardcover|softcover|perfectbound` and `?finish=print|paper`; `print` and
 *  `paper` alone, a stapled book in that finish; anything else, a hard cover. */
export function labBinding(binding: string | null, finish: string | null = null): EngineBinding {
  if (binding === 'print' || binding === 'paper') return bindingOf('softcover', binding);
  const f: LabFinish = finish === 'paper' ? 'paper' : 'print';
  return binding === 'softcover' || binding === 'perfectbound' ? bindingOf(binding, f) : { kind: 'hardcover' };
}

export const finishOf = (b: EngineBinding): LabFinish => (b.kind === 'hardcover' ? 'print' : b.finish);

/** The pages a book of this binding is shown with: a perfect bound one, never fewer than a glued spine holds. */
export const samplePages = (b: EngineBinding, pages: number): number =>
  b.kind === 'perfectbound' && pages < PERFECT_MIN_PAGES ? PERFECT_SAMPLE_PAGES : pages;
