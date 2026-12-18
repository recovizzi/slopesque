// The sounds of a book (ambiences and effects) and the plan that places them on its pages (SoundPlan). The plan sits
// in the book's skeleton, so the timeline is computed without loading a page. A cue's pages and sounds are checked
// together by `bookIssues` (book-rules.ts, through `soundIssues` of sound/rules.ts). The page turn plays the reader's
// own rustle, or a sound of the book.
import { z } from 'zod';
import { AssetIdSchema, CountSchema, NameSchema, PositiveSchema, UnitSchema } from './common.js';
import { UlidSchema } from '../ids.js';

export const SOUND_KINDS = ['ambiance', 'effect'] as const;
export const SOUND_QUALITIES = ['normal', 'light'] as const;

export const SoundSchema = z.strictObject({
  id: UlidSchema,
  name: NameSchema,
  /** The compressed MP3. */
  assetId: AssetIdSchema,
  kind: z.enum(SOUND_KINDS),
  durationS: PositiveSchema,
  bytes: CountSchema,
  /** `normal`: 96 kb/s stereo; `light`: 64 kb/s mono. */
  quality: z.enum(SOUND_QUALITIES),
  /** Relative to the general volume. */
  volume: UnitSchema,
});
export type Sound = z.infer<typeof SoundSchema>;

/** At most one per page: an ambience (or the silence that ends it) and an effect, set when the page turns. */
export const PageSoundCueSchema = z.strictObject({
  pageId: UlidSchema,
  ambianceSoundId: UlidSchema.nullable(),
  /** The « Silence » cue, never together with an ambience. */
  silence: z.boolean(),
  effectSoundId: UlidSchema.nullable(),
});
export type PageSoundCue = z.infer<typeof PageSoundCueSchema>;

export const SoundPlanSchema = z.strictObject({
  sounds: z.array(SoundSchema),
  cues: z.array(PageSoundCueSchema),
  crossfadeMs: z.number().int().min(0).max(10_000),
  /** The ambience's level while an effect plays. */
  duckRatio: UnitSchema,
  effectQueueMax: z.number().int().min(1).max(10),
  pageTurnSound: z.boolean(),
  /** The sound of `sounds` the page turn plays (its first `PAGE_TURN_PLAY_S` seconds); null: the reader's own paper
   *  rustle. A book kept before the choice existed reads null. */
  pageTurnSoundId: UlidSchema.nullable(),
  defaultVolume: UnitSchema,
});
export type SoundPlan = z.infer<typeof SoundPlanSchema>;

export const EMPTY_SOUND_PLAN: SoundPlan = {
  sounds: [],
  cues: [],
  crossfadeMs: 2000,
  duckRatio: 0.6,
  effectQueueMax: 3,
  pageTurnSound: false,
  pageTurnSoundId: null,
  defaultVolume: 0.6,
};

/** The most of a book's sound a page turn plays, seconds (a longer one is cut short, never refused). */
export const PAGE_TURN_PLAY_S = 3;
