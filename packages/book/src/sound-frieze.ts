// What the studio's frieze of the pages shows of the sounds (openspec add-book-app, book-app « Poser les sons sur les
// pages »; spec F-173, F-173c, F-175), read from the timeline's rules (`ambianceAt`, `soundsForSpread`), never decided again here:
// the pages by spread, under each its ambience — the sound heard there, « Silence », or nothing yet before the first
// ambience —, a flag where a cue starts it, the left page of a spread whose right page plays something else (« En
// paysage, la page de droite l'emporte »), and its effect. Also what the Page tab says is heard on a page.
import type { PageRef } from './schema/page.js';
import type { SoundPlan } from './schema/sound.js';
import { slotCues } from './sound/manifest.js';
import { ambianceAt, soundsForSpread } from './sound/timeline.js';
import { spreadsOf } from './spreads.js';

export interface FriezePage {
  /** Its slot (its index in the book). */
  slot: number;
  pageId: string;
  /** The ambience heard there (null: none), and whether that is a « Silence » (false before the first ambience). */
  ambiance: string | null;
  silence: boolean;
  /** A cue of this page sets the ambience (an ambience or « Silence »). */
  starts: boolean;
  /** In landscape this page's ambience is not heard: the right page of its spread plays another or « Silence ». */
  shadowed: boolean;
  effect: string | null;
}

export interface FriezeSpread {
  left: FriezePage | null;
  right: FriezePage | null;
}

export function friezeOf(plan: SoundPlan, pages: readonly PageRef[]): FriezeSpread[] {
  const cues = slotCues(
    plan,
    pages.map(p => p.id),
  );
  const at = new Map(cues.map(c => [c.pageIndex, c]));
  const page = (slot: number | null, shadowed: boolean): FriezePage | null => {
    if (slot === null) return null;
    const heard = ambianceAt(cues, slot);
    const cue = at.get(slot);
    return {
      slot,
      pageId: pages[slot].id,
      ambiance: heard.id,
      silence: heard.id === null && heard.from !== null,
      starts: cue !== undefined && (cue.ambiance !== null || cue.silence),
      shadowed,
      effect: cue?.effect ?? null,
    };
  };
  return spreadsOf(pages).map(s => {
    const left = s.left === null ? null : ambianceAt(cues, s.left).id;
    const both = s.left !== null && s.right !== null;
    const right = both ? soundsForSpread(cues, [s.left!, s.right!]).ambiance : null;
    return { left: page(s.left, both && left !== null && left !== right), right: page(s.right, false) };
  });
}

/** What a page hears: an ambience or « Silence » and the slot of the page that set it, or nothing yet. */
export type PageHearing =
  { kind: 'none' } | { kind: 'ambiance'; soundId: string; from: number } | { kind: 'silence'; from: number };

export function hearingAt(plan: SoundPlan, pages: readonly PageRef[], slot: number): PageHearing {
  const heard = ambianceAt(
    slotCues(
      plan,
      pages.map(p => p.id),
    ),
    slot,
  );
  if (heard.from === null) return { kind: 'none' };
  return heard.id === null
    ? { kind: 'silence', from: heard.from }
    : { kind: 'ambiance', soundId: heard.id, from: heard.from };
}
