// Pieces shared by several domains of the protocol: the GIF link and its schema, and the helpers that build a schema
// from a catalogue (one list, written once) or prove at compile time that a list agrees with the engines'. Only `isGifUrl`
// is re-exported (protocol/index.ts): the domains import the rest from here.
import { z } from 'zod';

/** A GIF sent or kept: a link to its provider, https on KLIPY or GIPHY only (never javascript:, data:, nor a tracker). */
export const isGifUrl = (u: string) => /^https:\/\/([a-z0-9-]+\.)*(klipy\.com|giphy\.com)\//i.test(u);
const gifUrl = z.url().refine(isGifUrl, 'Lien de GIF refusé.');
/** A GIF as an intent carries it. */
export const gifRef = z.object({
  id: z.string().max(64),
  provider: z.string().max(16),
  url: gifUrl,
  w: z.number().int(),
  h: z.number().int(),
  title: z.string().max(200),
  original: gifUrl.nullable(),
});

/** A UUID: an account's, a picture's, a sticker's, an emoji's. */
export const uuid = z.uuid();
/** The number of a row of the room: a message, a poll, a vote, a proposition. */
export const rowId = z.number().int().positive();
/** A room's key. */
export const roomKey = z.string().max(16);
/** An account's code, as a connection and the unread count carry it. */
export const accountCode = z.string().min(1).max(64);

/** Two types are the same (each assignable to the other). */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
/** Compile-time proof that two types are the same: `same<A, B>(true)` does not compile otherwise (a no-op at run
 *  time). For a schema written as a literal list (the wire's), tied to the type it must keep matching. */
export const same = <A, B>(proof: Same<A, B>) => proof;

/** A catalogue's keys, in its order: a zod enum's values (`z.enum(keysOf(NAMES))`, the same JSON schema as the list
 *  written out). */
export const keysOf = <K extends string>(catalogue: Record<K, unknown>) => Object.keys(catalogue) as [K, ...K[]];

/** A union of number literals, one per value, in their order (`z.union([z.literal(4), z.literal(5)])`: the same JSON
 *  schema, an anyOf of consts). */
export const literals = <const T extends readonly [number, ...number[]]>(values: T) =>
  z.union(values.map(v => z.literal(v)) as [z.ZodLiteral<T[number]>, ...z.ZodLiteral<T[number]>[]]);
