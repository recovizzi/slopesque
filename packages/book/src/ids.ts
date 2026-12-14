// Ids of the book's elements (books, pages, sounds): ULIDs, 26 characters of Crockford's base32 — 48 bits of time, so
// they sort by creation, then 80 random bits. A layer's id is the drawing's own (`newId` of `@slopesque/draw`).
import { z } from 'zod';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TIME_LENGTH = 10;
const RANDOM_LENGTH = 16;

export const UlidSchema = z.string().regex(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
export type Ulid = z.infer<typeof UlidSchema>;

/** The platform's random source, `length` characters' worth of 5-bit values. */
const randomValues = (length: number): Uint8Array => crypto.getRandomValues(new Uint8Array(length));

/** A new id at `now` (milliseconds); `random` gives 16 values below 32 (a test's own source). */
export function newUlid(now: number = Date.now(), random: () => Uint8Array = () => randomValues(RANDOM_LENGTH)): Ulid {
  let time = '';
  for (let t = Math.floor(now), i = 0; i < TIME_LENGTH; i++, t = Math.floor(t / 32)) time = ALPHABET[t % 32] + time;
  let tail = '';
  for (const v of random()) tail += ALPHABET[v % 32];
  return time + tail.slice(0, RANDOM_LENGTH);
}

/** The time (milliseconds) an id was made at. */
export function ulidTime(id: Ulid): number {
  let t = 0;
  for (const c of id.slice(0, TIME_LENGTH)) t = t * 32 + ALPHABET.indexOf(c);
  return t;
}
