// The Roulette's items, needle and round, read from the room's saved rules.
import { z } from 'zod';
import { readSaved } from '../../rooms/read-saved.js';

const SAVED = {
  items: z.array(z.object({ label: z.string(), weight: z.string() })),
  needle: z.number(),
  round: z.number().int().min(1),
};

/** The saved wheel: what fits of its items, needle and round (the others take their default). */
export const readSavedWheel = (raw: unknown) => readSaved(SAVED, raw);
