// The ambience timeline and the sounds a place of the book makes heard (spec « Frise des ambiances », « Sons d'une
// planche en paysage », « Sons d'une page en portrait »; F-173…F-173e, T-274). Pure and without zod: the reader's
// bundle imports it (`@slopesque/book/sound`). A place is the page slots on screen in reading order — 0 the front
// cover, 1…2n the interior pages, 2n + 1 the back cover —: a landscape spread's one or two pages, a portrait page, the
// cover the book is closed on.
import type { BookManifest } from '../schema/manifest.js';

/** The sound part of a manifest: what the reader plays. */
export type ManifestSound = NonNullable<BookManifest['sound']>;
/** One page's cue, by page slot. */
export type SlotCue = ManifestSound['cues'][number];

/** What plays at a page: an ambience, or silence (`id: null`), and the slot of the cue that set it (`from: null`
 *  before the first ambience of the book: silent). */
export interface Heard {
  id: string | null;
  from: number | null;
}

/** The ambience heard at a page slot: the last ambience or « Silence » cue at or before it. */
export function ambianceAt(cues: readonly SlotCue[], slot: number): Heard {
  let best: SlotCue | null = null;
  for (const c of cues)
    if (c.pageIndex <= slot && (c.ambiance !== null || c.silence) && (!best || c.pageIndex > best.pageIndex)) best = c;
  return best ? { id: best.ambiance, from: best.pageIndex } : { id: null, from: null };
}

/** What a place makes heard: the ambience of its last page (in landscape, the right page wins: the furthest in the
 *  reading) and the effects of its pages, left then right. */
export interface PlaceSounds {
  ambiance: string | null;
  effects: string[];
}

export function soundsForSpread(cues: readonly SlotCue[], slots: readonly number[]): PlaceSounds {
  const last = slots.at(-1);
  const effects: string[] = [];
  for (const s of slots) {
    const e = cues.find(c => c.pageIndex === s)?.effect;
    if (e) effects.push(e);
  }
  return { ambiance: last === undefined ? null : ambianceAt(cues, last).id, effects };
}

/** The stretch of pages an ambience cue covers: from its page to the page before the next ambience or « Silence » cue,
 *  or to the back cover (`last`: the back cover's slot). The studio's timeline draws them. */
export interface Span {
  id: string | null;
  from: number;
  to: number;
}

export function ambianceSpans(cues: readonly SlotCue[], last: number): Span[] {
  const marks = cues
    .filter(c => (c.ambiance !== null || c.silence) && c.pageIndex <= last)
    .sort((a, b) => a.pageIndex - b.pageIndex);
  return marks.map((c, i) => ({
    id: c.ambiance,
    from: c.pageIndex,
    to: (marks[i + 1]?.pageIndex ?? last + 1) - 1,
  }));
}
