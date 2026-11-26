// The Demi-disque as a player sees it (the host's answer hidden until the reveal), and the intents that run it.
import { z } from 'zod';

/** The Demi-disque's modes, as the server says them and the interface shows them (« Demi-disque · Amphithéâtre »). */
export const DISK_MODE_NAMES = { ray: 'Rayon libre', amphi: 'Amphithéâtre' } as const;
/** The Demi-disque's ranking's name (SCORE_NAMES). */
export const DISK_SCORE_NAME = 'du Demi-disque';

/** The Demi-disque as a player sees it (the host's answer hidden from the others until the reveal): engines' DiskState. */
export interface DiskView {
  rules: { topic: string; left: string; right: string; roundSeconds: 15 | 30 | 60; mode: 'ray' | 'amphi' };
  pending: Partial<DiskView['rules']> | null;
  round: number;
  phase: 'lobby' | 'writing' | 'guessing' | 'reveal';
  word: string;
  mode: 'ray' | 'amphi';
  target: number | null;
  host: string | null;
  guesses: Record<string, number>;
  results: Record<string, { distance: number; points: number; perfect: boolean }>;
  hostPoints: number | null;
  deadline: number | null;
}

export const diskIntents = {
  'disk:rules': z.object({
    topic: z.string().trim().min(1).max(60).optional(),
    left: z.string().trim().min(1).max(40).optional(),
    right: z.string().trim().min(1).max(40).optional(),
    roundSeconds: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
    mode: z.enum(['ray', 'amphi']).optional(),
  }),
  'disk:join': z.object({}),
  'disk:start': z.object({ word: z.string().trim().min(1).max(40), target: z.number() }),
  'disk:guess': z.object({ value: z.number() }),
  'disk:next': z.object({}),
} as const;

export interface DiskResults {
  'disk:rules': 'now' | 'pending';
  'disk:join': null;
  'disk:start': null;
  'disk:guess': null;
  'disk:next': null;
}
