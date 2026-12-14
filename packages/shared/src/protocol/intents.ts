// The intent registry (client -> server): every domain's zod schemas gathered under their `domain:verb` names, the
// types derived from them, and what each intent answers. The domains own their schemas; nothing is defined here twice.
import type { z } from 'zod';
import { booksIntents, type BooksResults } from './books.js';
import { cardsIntents, type CardsResults } from './cards/table.js';
import { coincheIntents, type CoincheResults } from './cards/coinche.js';
import { holdemIntents, type HoldemResults } from './cards/holdem.js';
import { tarotIntents, type TarotResults } from './cards/tarot.js';
import { chatIntents, type ChatResults } from './chat.js';
import { decksIntents, type DecksResults } from './decks.js';
import { diskIntents, type DiskResults } from './disk.js';
import { docIntents, type DocResults } from './doc.js';
import { effectsIntents, type EffectsResults } from './effects.js';
import { palmaresIntents, type PalmaresResults } from './palmares.js';
import { pollIntents, type PollResults } from './poll.js';
import { proposalsIntents, type ProposalsResults } from './proposals.js';
import { roomIntents, type RoomResults } from './room.js';
import { wheelIntents, type WheelResults } from './wheel.js';

export const intents = {
  ...roomIntents,
  ...chatIntents,
  ...diskIntents,
  ...pollIntents,
  ...docIntents,
  ...proposalsIntents,
  ...wheelIntents,
  ...palmaresIntents,
  ...cardsIntents,
  ...tarotIntents,
  ...holdemIntents,
  ...coincheIntents,
  ...effectsIntents,
  ...decksIntents,
  ...booksIntents,
} as const;
export type IntentName = keyof typeof intents;
export type Intent<N extends IntentName> = z.infer<(typeof intents)[N]>;
/** What a client passes after an intent's name: its body (every field it requires), optional for an intent without
 *  any (`request('host:ask')`). */
export type IntentArgs<N extends IntentName> =
  Record<never, never> extends Intent<N> ? [body?: Intent<N>] : [body: Intent<N>];

/** Every acknowledgement: ok with a value, or an error said to this player only (French). */
export type Ack<T = null> = { ok: true; value: T } | { ok: false; error: string };

/** What each intent answers: the domains' answers merged. */
export interface IntentResults
  extends
    RoomResults,
    ChatResults,
    DiskResults,
    PollResults,
    DocResults,
    ProposalsResults,
    WheelResults,
    PalmaresResults,
    CardsResults,
    TarotResults,
    HoldemResults,
    CoincheResults,
    EffectsResults,
    DecksResults,
    BooksResults {}

// Compile-time proof that the registry and the answers list the same intents (an error names the missing one).
type Missing<A extends string, B extends string> = Exclude<A, B>;
const intentsAndResultsAgree: [
  Missing<IntentName, keyof IntentResults>,
  Missing<keyof IntentResults, IntentName>,
] extends [never, never]
  ? true
  : never = true;
void intentsAndResultsAgree;

/** What an upload answers (POST /api/media). */
export type UploadResult = Ack<{ id: string; url: string; w: number; h: number }>;
