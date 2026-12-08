// The Demi-disque's round rules, number and guessing flag, read from the room's saved rules.
import { Disk as D } from '@slopesque/engines';
import { DISK_MODE_NAMES } from '@slopesque/shared';
import { z } from 'zod';
import { readSaved } from '../../rooms/read-saved.js';

const RULES = {
  topic: z.string(),
  left: z.string(),
  right: z.string(),
  roundSeconds: z.literal(D.ROUND_SECONDS),
  mode: z.custom<D.DiskMode>(mode => typeof mode === 'string' && mode in DISK_MODE_NAMES),
};
const SAVED = { round: z.number().int().min(1), guessing: z.boolean() };

/** The saved Demi-disque: the rules that fit (the others take their default), the round (default 1), whether a
 *  guessing was open. */
export function readSavedDisk(raw: unknown) {
  const rules = readSaved(RULES, typeof raw === 'object' && raw !== null && 'rules' in raw ? raw.rules : undefined);
  return { rules, ...readSaved(SAVED, raw) };
}
