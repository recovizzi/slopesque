// /effet: the visual effects on everyone's screen (not kept), their timings, and the intent that plays one.
import { z } from 'zod';
import { uuid } from './common.js';

/** /effet: a visual effect on everyone's screen (not kept). On a player's photo: hit, tomato, hammer. */
const EFFECTS = ['firework', 'confetti', 'hit', 'tomato', 'hammer', 'screamer'] as const;
export type EffectKind = (typeof EFFECTS)[number];
export const ON_PHOTO: readonly EffectKind[] = ['hit', 'tomato', 'hammer'];
/** How long each effect plays (ms): the server counts the ones running; 3 at a time for these two, else 1. */
export const EFFECT_MS: Record<EffectKind, number> = {
  firework: 4200,
  confetti: 3800,
  hit: 2300,
  tomato: 2900,
  hammer: 2900,
  screamer: 1300,
};
export const EFFECT_PARALLEL: Partial<Record<EffectKind, number>> = { firework: 3, confetti: 3 };
/** An effect sent to the room's players (the « effect » channel, outside the numbered events: a missed one is not replayed). */
export interface EffectView {
  id: string;
  kind: EffectKind;
  by: string;
  target: string | null;
  hue: number | null;
  picture: { kind: 'image' | 'emoji'; src: string } | null;
}

export const effectsIntents = {
  'effect:send': z.object({
    kind: z.enum(EFFECTS),
    target: uuid.nullable(), // a player's photo (hit, tomato, hammer); null: the whole screen
    picture: z
      .object({ kind: z.enum(['image', 'sticker', 'gif', 'emoji']), value: z.string().min(1).max(700_000) })
      .nullable(), // the screamer's picture; null for the others
  }),
} as const;

export interface EffectsResults {
  'effect:send': null;
}
