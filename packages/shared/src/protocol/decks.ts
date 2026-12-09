// The Paquets de cartes app (openspec: add-decks-app): each player's creations, kept with his account — trump sets
// for the Tarot (the Excuse and the 21 trumps, a picture for some or all), card backs (one picture) and sets of
// robots' names (10, BotNames) —, 10 at most together; the host's choice for his room's table (`cards:set-look`, a setting of the table), which the table shows from
// the next deal (`CardsTableView.look`, a snapshot taken at each deal). « Classique », Slopesque's own look, is no
// creation: it is the absence of a choice (null).
import { BotNames } from '@slopesque/engines';
import { z } from 'zod';
import { uuid } from './common.js';

/** A player's creations at most, trump sets, backs and robots' names together. */
export const DECK_LIMIT = 10;
/** A creation's name, at most. */
export const DECK_NAME_MAX = 32;
const DECK_KINDS = ['trumps', 'back', 'bots'] as const;
export type DeckKind = (typeof DECK_KINDS)[number];
/** A trump set's cards: « 0 » the Excuse, « 1 » … « 21 »; a back has only « 0 ». */
export const TRUMP_CARDS = 22;
/** The shape of a card's picture (in the cards' units, 60 × 84): the inside of a trump, inside its white border; a
 *  whole back. */
export const CARD_SHAPES = { trump: { w: 53, h: 77 }, back: { w: 60, h: 84 } } as const;
export type CardShape = keyof typeof CARD_SHAPES;
/** The widths of a card picture's versions: `table` (a hand, the table, the lists), `large` (the app's framing). */
export const CARD_WIDTHS = { table: 160, large: 400 } as const;
/** A card picture's height at a width, for its shape. */
export const cardHeight = (shape: CardShape, width: number) =>
  Math.round((width * CARD_SHAPES[shape].h) / CARD_SHAPES[shape].w);

/** A card's picture as the table draws it: its table version, and an animation's first picture (null: still). */
export interface CardPicture {
  src: string;
  still: string | null;
}
/** A card of one of my creations (the app): its picture, its large version, its weight on the server (all its
 *  versions). */
export interface DeckCard extends CardPicture {
  mediaId: string;
  large: string;
  animated: boolean;
  bytes: number;
}
/** One of my creations (the app). */
export interface DeckView {
  id: string;
  kind: DeckKind;
  name: string;
  /** A back: a white edge around its picture. */
  bordered: boolean;
  /** A back: its top half turned over at the bottom. */
  mirrored: boolean;
  /** « 0 » … « 21 » (a back: « 0 ») → its picture; a card without one keeps the Classique look. */
  cards: Record<string, DeckCard>;
  /** A set of robots' names: its 10 names in their order (null: another kind). */
  names: string[] | null;
  createdAt: number;
  updatedAt: number;
}
/** A creation as a room sees it: the host's lists, the table. */
export interface RoomDeckView {
  id: string;
  kind: DeckKind;
  name: string;
  /** Its creator (a member of the room). */
  owner: string;
  bordered: boolean;
  mirrored: boolean;
  cards: Record<string, CardPicture>;
  /** A set of robots' names: its 10 names (null: another kind). */
  names: string[] | null;
  updatedAt: number;
}
/** What the table shows (null: Classique), the same for every player: a snapshot taken at each deal. */
export interface CardsLook {
  trumps: RoomDeckView | null;
  back: RoomDeckView | null;
  /** The robots' names (null: Slopesque's): read again at each new round only. */
  bots: RoomDeckView | null;
}
/** The host's choice (a creation's id, null: Classique), from the next deal. */
export interface LookChoice {
  trumps: string | null;
  back: string | null;
  bots: string | null;
}
declare module './cards/table.js' {
  interface CardTableSettings {
    look: LookChoice;
  }
  interface CardsTableView {
    look: CardsLook;
  }
}

const name = z.string().trim().min(1).max(DECK_NAME_MAX);
const card = z
  .number()
  .int()
  .min(0)
  .max(TRUMP_CARDS - 1);
/** A set's 10 names: their shape only (the rule, BotNames.problems, is the server's to say clearly). */
const names = z.array(z.string().max(64)).length(BotNames.COUNT);
const fraction = z.number().min(0).max(1);
/** A frame in an animation, in fractions of its size (its first picture, oriented). */
const crop = z.object({ x: fraction, y: fraction, w: fraction.positive(), h: fraction.positive() });
export type CardCrop = z.infer<typeof crop>;

export const decksIntents = {
  'deck:list': z.object({}),
  /** A new creation (10 at most); a back comes with its picture, a set of robots' names with its names (null: a trump
   *  set, empty). */
  'deck:create': z.object({
    kind: z.enum(DECK_KINDS),
    name,
    back: z.object({ mediaId: uuid, bordered: z.boolean(), mirrored: z.boolean() }).nullable(),
    names: names.nullable(),
  }),
  'deck:rename': z.object({ id: uuid, name }),
  /** A card's picture (an upload of `deck:get-ticket`), or the Classique look again (null). */
  'deck:set-card': z.object({ id: uuid, card, mediaId: uuid.nullable() }),
  /** Two cards of a trump set swap their pictures. */
  'deck:swap': z.object({ id: uuid, first: card, second: card }),
  'deck:set-back': z.object({ id: uuid, bordered: z.boolean(), mirrored: z.boolean() }),
  /** A set of robots' names: its 10 names, in their order. */
  'deck:set-names': z.object({ id: uuid, names }),
  'deck:duplicate': z.object({ id: uuid }),
  'deck:remove': z.object({ id: uuid }),
  /** An upload ticket for a card's picture: its shape, and an animation's frame (null: a still picture, framed by the
   *  panel). */
  'deck:get-ticket': z.object({ shape: z.enum(['trump', 'back']), crop: crop.nullable() }),
  /** The creations the host may choose in the room: its current members'. */
  'deck:list-room': z.object({}),
  /** The host: the table's trumps or back (null: Classique), from the next deal. */
  'cards:set-look': z.object({ kind: z.enum(DECK_KINDS), deck: uuid.nullable() }),
} as const;

export interface DecksResults {
  'deck:list': DeckView[];
  'deck:create': DeckView;
  'deck:rename': DeckView;
  'deck:set-card': DeckView;
  'deck:swap': DeckView;
  'deck:set-back': DeckView;
  'deck:set-names': DeckView;
  'deck:duplicate': DeckView;
  'deck:remove': null;
  'deck:get-ticket': { ticket: string; url: string };
  'deck:list-room': RoomDeckView[];
  'cards:set-look': null;
}
