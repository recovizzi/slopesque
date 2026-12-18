// The studio's changes to the sound plan (openspec add-book-app, book-app « Sons d'un livre », « Poser les sons sur
// les pages »; spec F-170…F-172, F-175): a sound added, changed or taken out, an ambience, « Silence » or an effect put
// on a page, moved to another or taken off, the page turn's sound chosen. Each gives the plan to keep, never against
// invariant 8 (sound-rules.ts): a mark the plan does not know is refused (the same plan comes back), « Silence » and an
// ambience take each other's place on a page, a cue left with nothing goes.
import type { PageSoundCue, Sound, SoundPlan } from './schema/sound.js';
import { cueOf } from './sound-rules.js';

/** The two tracks of a page: its ambience (or « Silence ») and its effect. */
export type SoundTrack = 'ambiance' | 'effect';

/** What is put on a page: a sound by its id, or « Silence » (never a sound id: those are ULIDs, upper case). */
export const SILENCE = 'silence';
export type SoundMark = string;

/** Past this weight of sounds the book says it gets heavy (spec T-271: a warning, never a stop). */
export const SOUNDS_HEAVY_BYTES = 15 * 1024 * 1024;

/** The track a mark goes on; null for a sound the plan does not have. */
export function trackOf(plan: SoundPlan, mark: SoundMark): SoundTrack | null {
  if (mark === SILENCE) return 'ambiance';
  return plan.sounds.find(s => s.id === mark)?.kind ?? null;
}

/** The mark a page has on a track (null: none). */
export function markOf(plan: SoundPlan, pageId: string, track: SoundTrack): SoundMark | null {
  const cue = cueOf(plan, pageId);
  if (!cue) return null;
  if (track === 'effect') return cue.effectSoundId;
  return cue.silence ? SILENCE : cue.ambianceSoundId;
}

const empty = (pageId: string): PageSoundCue => ({
  pageId,
  ambianceSoundId: null,
  silence: false,
  effectSoundId: null,
});

/** The plan with the page's cue made by `change` (added, replaced in place, or taken out when left empty). */
function withCue(plan: SoundPlan, pageId: string, change: (cue: PageSoundCue) => PageSoundCue): SoundPlan {
  const before = cueOf(plan, pageId);
  const cue = change(before ?? empty(pageId));
  const keep = cue.silence || cue.ambianceSoundId !== null || cue.effectSoundId !== null;
  if (!before) return keep ? { ...plan, cues: [...plan.cues, cue] } : plan;
  return {
    ...plan,
    cues: keep ? plan.cues.map(c => (c.pageId === pageId ? cue : c)) : plan.cues.filter(c => c.pageId !== pageId),
  };
}

/** `mark` put on its track of the page (what the page had there goes); refused for a sound the plan lacks. */
export function putMark(plan: SoundPlan, pageId: string, mark: SoundMark): SoundPlan {
  const track = trackOf(plan, mark);
  if (!track || markOf(plan, pageId, track) === mark) return plan;
  return withCue(plan, pageId, cue =>
    track === 'effect'
      ? { ...cue, effectSoundId: mark }
      : { ...cue, ambianceSoundId: mark === SILENCE ? null : mark, silence: mark === SILENCE },
  );
}

/** The page's track emptied. */
export function clearMark(plan: SoundPlan, pageId: string, track: SoundTrack): SoundPlan {
  if (markOf(plan, pageId, track) === null) return plan;
  return withCue(plan, pageId, cue =>
    track === 'effect' ? { ...cue, effectSoundId: null } : { ...cue, ambianceSoundId: null, silence: false },
  );
}

/** The mark of `from`'s track moved to `to` (what `to` had there goes). */
export function moveMark(plan: SoundPlan, from: string, to: string, track: SoundTrack): SoundPlan {
  const mark = markOf(plan, from, track);
  if (mark === null || from === to) return plan;
  return putMark(clearMark(plan, from, track), to, mark);
}

/** A sound added to the book (its id must be new). */
export const addSound = (plan: SoundPlan, sound: Sound): SoundPlan =>
  plan.sounds.some(s => s.id === sound.id) ? plan : { ...plan, sounds: [...plan.sounds, sound] };

/** What may change of a sound: its name, its volume, and its file (replaced, or its quality changed). */
export type SoundChange = Partial<Pick<Sound, 'name' | 'volume' | 'assetId' | 'durationS' | 'bytes' | 'quality'>>;

/** The sound changed (its file replaced or compressed again: still the page turn's if it was). */
export function changeSound(plan: SoundPlan, id: string, change: SoundChange): SoundPlan {
  const at = plan.sounds.findIndex(s => s.id === id);
  if (at < 0) return plan;
  const sounds = [...plan.sounds];
  sounds[at] = { ...sounds[at], ...change };
  return { ...plan, sounds };
}

/** The page turn's choice: no noise, the reader's own rustle, or a sound of the book (its id: a ULID, upper case). */
export const PAGE_TURN_NONE = 'none';
export const PAGE_TURN_RUSTLE = 'rustle';
export type PageTurnChoice = string;

export const pageTurnOf = (plan: SoundPlan): PageTurnChoice =>
  !plan.pageTurnSound ? PAGE_TURN_NONE : (plan.pageTurnSoundId ?? PAGE_TURN_RUSTLE);

/** The page turn chosen; refused (the same plan) for a sound the book does not have. */
export function choosePageTurn(plan: SoundPlan, choice: PageTurnChoice): SoundPlan {
  if (choice === pageTurnOf(plan)) return plan;
  if (choice === PAGE_TURN_NONE) return { ...plan, pageTurnSound: false, pageTurnSoundId: null };
  if (choice === PAGE_TURN_RUSTLE) return { ...plan, pageTurnSound: true, pageTurnSoundId: null };
  return plan.sounds.some(s => s.id === choice) ? { ...plan, pageTurnSound: true, pageTurnSoundId: choice } : plan;
}

/** What the book's sounds weigh, bytes. */
export const soundsBytes = (plan: SoundPlan): number => plan.sounds.reduce((n, s) => n + s.bytes, 0);
