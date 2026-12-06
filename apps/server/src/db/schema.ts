// The database (openspec: plan-slopesque-v1, design decision 5). Everything of a room goes with it (ON DELETE CASCADE);
// only accounts live outside rooms. Pictures are rows of `media`; a row that points to a picture gone either loses it
// (a chat message: « Image plus disponible ») or goes with it (a sticker, an emoji, a card's picture).
import { sql } from 'drizzle-orm';
import type { GifRef, LinkPreview, MediaView, MessageKind, PalmaresEvent } from '@slopesque/shared';
import {
  bigserial,
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** What a message keeps in `data` besides its kind's own fields (vote, chatPoll, credit…): the link preview. */
export type MessageData = Record<string, unknown> & { preview?: LinkPreview };
/** What a result keeps in `data`: the event as sent, without what is read at list time. */
export type PalmaresData = Omit<PalmaresEvent, 'at' | 'game' | 'id' | 'name' | 'hue'>;

const at = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

/** A player: found by the HMAC of his code (never the code). */
export const accounts = pgTable('accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  codeHmac: text('code_hmac').notNull().unique(),
  name: text('name').notNull().default(''),
  hue: integer('hue'),
  quick: text('quick'),
  rooms: jsonb('rooms').$type<{ key: string; name: string; pending: boolean }[]>().notNull().default([]),
  gifFavorites: jsonb('gif_favorites').$type<unknown[]>().notNull().default([]),
  createdAt: at('created_at'),
  lastSeenAt: at('last_seen_at'),
});

/** Past pseudos, for the admin's search (accounts:find). */
export const accountNames = pgTable(
  'account_names',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    at: at('at'),
  },
  t => [index('account_names_account').on(t.accountId), index('account_names_name').on(t.name)],
);

/** Codes replaced (renewed, or reset by an admin): refused for ever, never given again. */
export const retiredCodes = pgTable('retired_codes', {
  codeHmac: text('code_hmac').primaryKey(),
  retiredAt: at('retired_at'),
});

export const rooms = pgTable('rooms', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: text('key').notNull().unique(),
  name: text('name').notNull().default(''),
  hostId: uuid('host_id').references(() => accounts.id, { onDelete: 'set null' }),
  rules: jsonb('rules').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: at('created_at'),
  lastActivityAt: at('last_activity_at'),
});

/** A stored picture: one per (usage, sha256) — the same file sent again is the same picture (media-storage). */
export const media = pgTable(
  'media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usage: text('usage').notNull(), // emoji, sticker, photo, chat, poll, card, preview, proposal
    sha256: text('sha256').notNull(),
    bucket: text('bucket').notNull(),
    objectKey: text('object_key').notNull(),
    mime: text('mime').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    bytes: integer('bytes').notNull(),
    // a chat image's large version, for the viewer (openspec update-image-formats); null: none (other usages, a small
    // picture already whole in the version shown)
    fullKey: text('full_key'),
    fullBytes: integer('full_bytes'),
    animated: boolean('animated').notNull().default(false), // more than one picture (a GIF, an animated WebP)
    frames: integer('frames').notNull().default(1), // its pictures (a GIF download only up to LIMITS.gifFrames)
    // an animated card's first picture, still (shown under « réduire les animations »; openspec add-decks-app)
    stillKey: text('still_key'),
    stillBytes: integer('still_bytes'),
    createdAt: at('created_at'),
    // chat images: 7 days after the last sending; a poll's: while it lasts; a card's freed: 6 hours (a deal keeps it);
    // a proposition's: 7 days as a draft, none once published (kept while shown)
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  t => [uniqueIndex('media_usage_sha').on(t.usage, t.sha256)],
);

/** A player in a room: what is his there (scores, credit, photo…). */
export const roomMembers = pgTable(
  'room_members',
  {
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    hue: integer('hue').notNull(),
    scores: jsonb('scores').$type<Record<string, number>>().notNull().default({}), // the ranking of each game (disk, tdc, tarot), reset one by one
    credit: integer('credit').notNull().default(0),
    photoId: uuid('photo_id').references(() => media.id, { onDelete: 'set null' }),
    playing: boolean('playing').notNull().default(false),
    joinedAt: at('joined_at'),
    lastSeenAt: at('last_seen_at'),
  },
  t => [primaryKey({ columns: [t.roomId, t.accountId] })],
);

/** The chat (30 days). kind: text, system, media, vote, credit, poll, removed (a picture its author took off, no text
 *  left: `media_kind` says what it was; add-message-edit), doc (a Texte riche document: its whole text in `text`, the
 *  document and its mentions in `data`; add-richtext-app), proposal (the line of a published proposition, from its
 *  author: a ProposalMessageData in `data`; add-proposals-app); `data` holds a vote's, a credit change's or a poll
 *  continued in the chat (its answers: the server shows them only once it is closed). */
export const messages = pgTable(
  'messages',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').references(() => accounts.id, { onDelete: 'set null' }),
    kind: text('kind').$type<MessageKind>().notNull(),
    text: text('text').notNull().default(''),
    mediaId: uuid('media_id').references(() => media.id, { onDelete: 'set null' }),
    mediaKind: text('media_kind').$type<MediaView['kind']>(), // what the picture was (image, sticker, gif), kept when it is gone
    gif: jsonb('gif').$type<GifRef>(), // a GIF: a link to the provider, not stored
    replyTo: bigint('reply_to', { mode: 'number' }), // no foreign key: the quoted message may be gone (30 days)
    data: jsonb('data').$type<MessageData>(),
    scope: text('scope'), // a game's system line: the activity's session (« cards#12 »), shown only during it
    createdAt: at('created_at'),
    editedAt: timestamp('edited_at', { withTimezone: true }), // its text's last edit by its author (add-message-edit)
    // the server rewrote it (add-stickers-app): an emoji renamed in its text, a sticker deleted from it, its quote
    // changed — a device that kept it gets it again at its next join (ChatService.since)
    rewrittenAt: timestamp('rewritten_at', { withTimezone: true }),
    // a Texte riche document's edit opened by its author (add-richtext-app): its save is accepted 15 minutes from then
    editOpenedAt: timestamp('edit_opened_at', { withTimezone: true }),
  },
  t => [index('messages_room').on(t.roomId, t.id), index('messages_created').on(t.createdAt)],
);

export const reactions = pgTable(
  'reactions',
  {
    messageId: bigint('message_id', { mode: 'number' })
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    emoji: text('emoji').notNull(),
    at: at('at'),
  },
  t => [primaryKey({ columns: [t.messageId, t.accountId, t.emoji] })],
);

/** Who last changed a picture of the room's library, and when (null: never; openspec add-stickers-app). */
const updated = () => ({
  updatedBy: uuid('updated_by').references(() => accounts.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }),
});

/** The room's sticker library (60 at most: LIBRARY_LIMITS): removed, or its picture gone → the sticker goes. */
export const stickers = pgTable(
  'stickers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    addedBy: uuid('added_by').references(() => accounts.id, { onDelete: 'set null' }),
    createdAt: at('created_at'),
    usedAt: at('used_at'),
    ...updated(),
  },
  t => [index('stickers_room').on(t.roomId)],
);

/** The room's custom emoji (100 at most): `:name:` in a text; its `id` stays when it is renamed. */
export const customEmoji = pgTable(
  'custom_emoji',
  {
    id: uuid('id').notNull().unique().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    addedBy: uuid('added_by').references(() => accounts.id, { onDelete: 'set null' }),
    createdAt: at('created_at'),
    ...updated(),
  },
  t => [primaryKey({ columns: [t.roomId, t.name] })],
);

/** A player's creation of the Paquets de cartes app (openspec: add-decks-app), with his account (10 at most: DECK_LIMIT):
 *  a trump set (« trumps »), a card back (« back »: a white edge, mirrored) or a set of robots' names (« bots »). */
export const cardDesigns = pgTable(
  'card_designs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    name: text('name').notNull(),
    edge: boolean('edge').notNull().default(true),
    mirror: boolean('mirror').notNull().default(false),
    /** A set of robots' names (kind « bots »): its 10 names, in their order; null for the other kinds. */
    names: jsonb('names').$type<string[]>(),
    createdAt: at('created_at'),
    updatedAt: at('updated_at'),
  },
  t => [index('card_designs_owner').on(t.ownerId)],
);

/** A creation's pictures: « 0 » the Excuse … « 21 » (a back: 0); a card without one keeps the Classique look. A
 *  duplicated creation shares its pictures (the same media). */
export const cardDesignCards = pgTable(
  'card_design_cards',
  {
    designId: uuid('design_id')
      .notNull()
      .references(() => cardDesigns.id, { onDelete: 'cascade' }),
    card: integer('card').notNull(),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
  },
  t => [primaryKey({ columns: [t.designId, t.card] }), index('card_design_cards_media').on(t.mediaId)],
);

/** The Palmarès: every result, kept with the room (a reset of the scores doesn't touch it). */
export const palmares = pgTable(
  'palmares',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    game: text('game').notNull(),
    data: jsonb('data').$type<PalmaresData>().notNull(),
    at: at('at'),
  },
  t => [index('palmares_room').on(t.roomId, t.game)],
);

/** What the admin did from the console (never a user code). */
export const adminLog = pgTable('admin_log', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  at: at('at'),
  command: text('command').notNull(),
  target: text('target'),
  details: jsonb('details').$type<Record<string, unknown>>(),
});

export const now = sql`now()`;

// the Propositions' tables (add-proposals-app), in their own file
export * from './proposals-schema.js';
