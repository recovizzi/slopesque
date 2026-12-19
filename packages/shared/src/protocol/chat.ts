// The chat: messages, quotes, pictures, link previews, stickers, custom emoji, GIFs, and the intents that send, react
// and manage them.
import type { Vote } from '@slopesque/engines';
import { z } from 'zod';
import { GIF_FAVORITES_MAX } from '../constants.js';
import type { TextRange } from '../emoji-rename.js';
import { MAX_MENTIONS, SPECIAL_MENTIONS, type Mention } from '../mentions.js';
import type { BookMessageData } from './books.js';
import type { ChatPollView } from './poll.js';
import type { DocMessageData } from './doc.js';
import type { ProposalMessageData } from './proposals.js';
import { EMOJI_NAME } from '../syntax.js';
import { gifRef, rowId, uuid } from './common.js';

/** A quoted message: what a reply shows above itself; `gone` once the quoted one is deleted (30 days); `removed`: its
 *  picture (`kind`) taken off by its author with no text left (« Image retirée »; openspec: add-message-edit). */
export interface Quote {
  id: number;
  from: string | null;
  text: string;
  /** The picture's kind when the quoted message has one (image, sticker, gif), else the message's. */
  kind: MessageKind | MediaView['kind'];
  gone: boolean;
  expired: boolean; // a chat image past its week
  removed: boolean;
  /** The quoted message's mentions that fit whole in `text` (add-mentions), as in a message's `data.mentions` (its
   *  frozen participants left out: a quote shows its mentions as text). */
  mentions: Mention[];
}
/** What every message has, whatever its kind (MessageView: with its kind and that kind's data). */
export interface MessageBase {
  id: number;
  from: string | null; // null: the room (system)
  text: string;
  at: number;
  reply: Quote | null;
  reactions: Record<string, string[]>;
  media: MediaView | null;
  preview: LinkPreview | null; // the first link's preview, read by the server (arrives after the message)
  scope: string | null; // a game's system line: shown only during that activity's session (RoomState.scope)
  /** When its author last edited its text (ms, the server's clock; openspec: add-message-edit); never edited: null. */
  editedAt: number | null;
}
/** The `data` of a player's text or picture (its mentions, the participants frozen for its « @activity »: mentions.ts)
 *  and of a line of the room (the ranges it names literally: emoji-rename.ts), each only when kept; null: none. */
export interface TextMessageData {
  mentions?: Mention[];
  participants?: string[];
  literal?: TextRange[];
}
/** A vote's message: its `data` is the vote (the engines' Vote), rewritten as it goes (its votes, then its result). */
export interface VoteMessageData {
  vote: Vote;
}
/** A social credit line's `data`: who gave it, to whom, how much, its tier and its words. */
export type CreditMessageData = { by: string; to: string; delta: number; tier: string; words: string };
/** A poll's message: its `data` is the poll as its reader sees it (a stored one is made into a view by the server). */
export interface PollMessageData {
  chatPoll: ChatPollView;
}
/** The `data` of each kind of message: text, a player's message; media, with a picture (or a GIF); removed, a picture
 *  its author took off, no text left (its `media` says what it was: « Image retirée »; openspec: add-message-edit);
 *  system, a line of the room; vote; credit, a change of social credit; poll, a poll of the chat; doc, a Texte riche
 *  document (its `text` the document's shown title; openspec: add-richtext-app); proposal, a proposition's
 *  publication (openspec: add-proposals-app); book, a published book's card (its `text` the book's title; add-book-app). */
export interface MessageDataOf {
  text: TextMessageData | null;
  system: TextMessageData | null;
  media: TextMessageData | null;
  vote: VoteMessageData;
  credit: CreditMessageData;
  poll: PollMessageData;
  removed: TextMessageData | null;
  doc: DocMessageData;
  proposal: ProposalMessageData;
  book: BookMessageData;
}
/** The kinds of message the room holds. */
export type MessageKind = keyof MessageDataOf;
/** A message's kind and its data, that kind's (`m.kind === 'vote'` makes `m.data` a VoteMessageData). */
export type MessageKindData = { [K in MessageKind]: { kind: K; data: MessageDataOf[K] } }[MessageKind];
/** A message of the chat, by its kind. */
export type MessageView = MessageBase & MessageKindData;
/** A message of one kind. */
export type MessageOf<K extends MessageKind> = MessageBase & { kind: K; data: MessageDataOf[K] };
/** A picture in a message: src null once it is gone (a chat image after 7 days, a sticker removed), or `removed` by
 *  its author (a message of kind `removed`). A GIF is a link to its provider (not stored): `gif` says which. `src` is
 *  the version shown in the chat; `full` the large one, for the image viewer (openspec: update-image-formats, Deux
 *  tailles), null without one (a sticker, a GIF, a small picture already whole in `src`, or gone). Both are served
 *  by our server under the same id: `GET /media/<id>/download?as=webp|png|gif` gives the large one as a file. */
export interface MediaView {
  kind: 'image' | 'sticker' | 'gif';
  src: string | null;
  full: string | null;
  /** More than one picture (a GIF, an animated WebP): the viewer offers a GIF download, else a PNG. */
  animated: boolean;
  /** Its pictures as stored (1: still; more: animated; 0: not ours — a provider's GIF — or gone): the viewer offers a
   *  GIF download up to LIMITS.gifFrames (openspec add-image-viewer, Le GIF d'une longue animation). */
  frameCount: number;
  w: number;
  h: number;
  gif: GifRef | null;
  removed: boolean;
}
/** A GIF of a provider: `url` what the chat shows (often a WebP), `original` its standard GIF at its best size (the
 *  viewer's download; null when the provider gives none). */
export interface GifRef {
  id: string;
  provider: string;
  url: string;
  w: number;
  h: number;
  title: string;
  original: string | null;
}
/** A GIF kept before `original` existed (a message, the favourites, a cached page, the device's recent ones): with
 *  `original` set — deduced from its link when the provider's links say it (openspec add-image-viewer, decision 11):
 *  GIPHY's standard GIF is `giphy.gif` next to any of its renditions; a link that is already a GIF is its own —, else
 *  null. */
export const gifRefOf = (g: Omit<GifRef, 'original'> & { original?: string | null }): GifRef => ({
  ...g,
  original: g.original ?? standardGif(g.url),
});
const GIPHY_RENDITION =
  /^(https:\/\/media\d*\.giphy\.com\/media\/(?:[\w.-]+\/)*[\w-]+\/)[\w.-]+\.(?:gif|webp)(?:\?.*)?$/i;
/** The standard GIF of a provider's link, when it can be told from it. */
function standardGif(url: string) {
  const giphy = url.match(GIPHY_RENDITION);
  if (giphy) return `${giphy[1]}giphy.gif`;
  return /^https:\/\/([a-z0-9-]+\.)*klipy\.com\/[^?#]+\.gif(?:[?#].*)?$/i.test(url) ? url : null;
}
export interface LinkPreview {
  kind: 'card' | 'video';
  url: string;
  site: string;
  title: string;
  text: string | null; // a card's description
  image: string | null; // ours (a picture stored for a week)
  /** A YouTube video's id (checked by the server), played after a click by the server's own page (youtube-player.ts):
   *  null for any other preview. */
  videoId: string | null;
}
/** Who added a picture of the room's library and when, who changed it last and when (null: never changed; a sticker,
 *  without a name, never is today); `by` null: an account gone. Times in ms (openspec: add-stickers-app). */
export interface LibraryItem {
  id: string;
  w: number;
  h: number;
  bytes: number;
  /** A GIF or an animated WebP: kept animated. */
  animated: boolean;
  by: string | null;
  at: number;
  updatedBy: string | null;
  updatedAt: number | null;
}
/** A sticker of the room's library (no name). The list comes by last use (the chat's sticker panel). */
export interface StickerView extends LibraryItem {
  src: string;
}
/** A custom emoji of the room: `:name:` in a text shows `url`. Its id stays when it is renamed. */
export interface EmojiView extends LibraryItem {
  name: string;
  url: string;
}
export interface ChatPage {
  messages: MessageView[];
  more: boolean;
  /** At the top of the chat when nothing older remains: « Début de la conversation », or older messages deleted. */
  start: 'begin' | 'purged' | null;
  /** A join with the last message the device kept (`room:join`'s `after`): only what follows `after` is sent (the new
   *  messages and a refresh of the last ones kept); the device keeps the rest. Null: the page replaces what the device
   *  had. */
  after: number | null;
}

/** GIF results: the provider that answered, or why there is none (no key, key refused, no answer). */
export interface GifPage {
  items: GifRef[];
  next: number | null;
  provider: string | null;
  error: 'no-key' | 'refused' | 'down' | null;
}

const MAX_TEXT = 500;
/** A custom emoji's name: 2 to 24 lower-case letters without accents, digits or `_`. */
const emojiName = z.string().regex(EMOJI_NAME);
/** Who a message mentions (openspec: add-mentions): each member's id, or a special word (« @everyone »,
 *  « @activity »), and where its « @ » is in the text sent; the server checks each one (mentions.ts checkMentions)
 *  and keeps them in the message's `data.mentions` (with `data.participants`, frozen, for « @activity »). Always
 *  sent with a text, empty when it mentions nobody. */
const at = z.number().int().min(0).max(MAX_TEXT);
const mentions = z
  .array(z.union([z.object({ id: uuid, at }), z.object({ special: z.enum(SPECIAL_MENTIONS), at })]))
  .max(MAX_MENTIONS);
export const chatIntents = {
  'chat:list': z.object({ before: rowId }),
  'chat:send': z.object({
    text: z.string().trim().min(1).max(MAX_TEXT),
    replyTo: rowId.nullable(),
    mentions,
  }),
  /** My message's new text (openspec: add-message-edit): a text, or a picture's text; `removeMedia`: its picture taken
   *  off with it (never replaced). The server checks who, which message, and its 5 minutes (message-edit.ts
   *  editCheck), and checks the mentions again. */
  'chat:edit': z.object({
    id: rowId,
    // empty: refused by the server in words without a picture (« Le message ne peut pas être vide. »)
    text: z.string().trim().max(MAX_TEXT),
    mentions,
    removeMedia: z.boolean(),
  }),
  'chat:react': z.object({ id: rowId, emoji: z.string().min(1).max(64) }),
  'media:get-ticket': z.object({ usage: z.enum(['chat', 'sticker', 'emoji', 'photo', 'poll', 'proposal']) }),
  'chat:send-image': z.object({
    mediaId: uuid,
    text: z.string().trim().max(MAX_TEXT),
    replyTo: rowId.nullable(),
    mentions,
  }), // text: what is written with the picture ('' : none)
  'chat:send-gif': z.object({
    gif: gifRef,
    text: z.string().trim().max(MAX_TEXT),
    replyTo: rowId.nullable(),
    mentions,
  }),
  'sticker:add': z.object({ mediaId: uuid, send: z.boolean() }),
  'chat:send-sticker': z.object({
    id: uuid,
    text: z.string().trim().max(MAX_TEXT),
    replyTo: rowId.nullable(),
    mentions,
  }),
  'sticker:remove': z.object({ id: uuid }),
  'emoji:add': z.object({ name: emojiName, mediaId: uuid }),
  /** An emoji of the room renamed by any player (openspec: add-stickers-app): its uses in the chat follow. */
  'emoji:rename': z.object({ id: uuid, name: emojiName }),
  'emoji:remove': z.object({ id: uuid }),
  'photo:set': z.object({ mediaId: uuid.nullable() }),
  'gif:search': z.object({
    query: z.string().trim().min(1).max(60),
    page: z.number().int().min(0).max(100_000),
    provider: z.string().max(16).nullable(),
  }),
  'gif:list-trending': z.object({
    page: z.number().int().min(0).max(100_000),
    provider: z.string().max(16).nullable(),
  }),
  'gif:set-favorites': z.object({ favorites: z.array(gifRef).max(GIF_FAVORITES_MAX) }),
} as const;

export interface ChatResults {
  'chat:list': ChatPage;
  'chat:send': null;
  'chat:edit': null;
  'chat:react': null;
  'media:get-ticket': { ticket: string; url: string };
  'chat:send-image': null;
  'chat:send-gif': null;
  'sticker:add': StickerView; // the sticker (to show it in the preview before sending it)
  'chat:send-sticker': null;
  'sticker:remove': null;
  'emoji:add': null;
  'emoji:rename': null;
  'emoji:remove': null;
  'photo:set': null;
  'gif:search': GifPage;
  'gif:list-trending': GifPage;
  'gif:set-favorites': null;
}
