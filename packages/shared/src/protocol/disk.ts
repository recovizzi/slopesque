// The Demi-disque as a player sees it (the host's answer hidden until the reveal), and the intents that run it.
import { Disk } from '@slopesque/engines';
import { z } from 'zod';
import { keysOf, literals, same } from './common.js';

/** The Demi-disque's modes, as the server says them and the interface shows them (« Demi-disque · Amphithéâtre »):
 *  the one list of the modes (the intents' schemas, the activity choice). */
export const DISK_MODE_NAMES = { ray: 'Rayon libre', amphi: 'Amphithéâtre' } as const;
export type DiskMode = keyof typeof DISK_MODE_NAMES;
/** The modes, in their order, for the schemas (disk:set-rules, the activity choice). */
export const DISK_MODES = keysOf(DISK_MODE_NAMES);
same<DiskMode, Disk.DiskMode>(true); // the engines' modes
/** The Demi-disque's ranking's name (SCORE_NAMES). */
export const DISK_SCORE_NAME = 'du Demi-disque';

/** The Demi-disque as a player sees it (the host's answer hidden from the others until the reveal): engines' DiskState. */
export interface DiskView {
  rules: {
    topic: string;
    left: string;
    right: string;
    roundSeconds: (typeof Disk.ROUND_SECONDS)[number];
    mode: DiskMode;
  };
  pending: Partial<DiskView['rules']> | null;
  round: number;
  phase: 'lobby' | 'writing' | 'guessing' | 'reveal';
  word: string;
  mode: DiskMode;
  target: number | null;
  host: string | null;
  guesses: Record<string, number>;
  results: Record<string, { distance: number; points: number; perfect: boolean }>;
  hostPoints: number | null;
  deadline: number | null;
}

export const diskIntents = {
  'disk:set-rules': z.object({
    topic: z.string().trim().min(1).max(60).optional(),
    left: z.string().trim().min(1).max(40).optional(),
    right: z.string().trim().min(1).max(40).optional(),
    roundSeconds: literals(Disk.ROUND_SECONDS).optional(),
    mode: z.enum(DISK_MODES).optional(),
  }),
  'disk:join': z.object({}),
  'disk:start': z.object({ word: z.string().trim().min(1).max(40), target: z.number() }),
  'disk:guess': z.object({ value: z.number() }),
  'disk:continue': z.object({}),
} as const;

export interface DiskResults {
  'disk:set-rules': 'now' | 'pending';
  'disk:join': null;
  'disk:start': null;
  'disk:guess': null;
  'disk:continue': null;
}
