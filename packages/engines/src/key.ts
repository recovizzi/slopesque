// Room keys: XXXX-XXXX in the keys' alphabet (openspec: game-session).
import { randomSigns } from './random.js';

/** Room keys and drawn user codes: no I, L, O, 0 or 1 (they look alike). */
export const KEY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // gitleaks:allow (an alphabet, not a key)

/** A key as typed (any case, with or without the dash) → XXXX-XXXX, or null if it can't be one. */
export function normalizeKey(s: string): string | null {
  const raw = s.toUpperCase().replace(/[\s-]/g, '');
  if (raw.length !== 8 || [...raw].some(c => !KEY_ALPHABET.includes(c))) return null;
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export function newKey() {
  const raw = randomSigns(8, KEY_ALPHABET);
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}
