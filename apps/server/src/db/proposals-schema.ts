// The Propositions' tables (openspec: add-proposals-app, design decision 5), re-exported by schema.ts: a room's
// propositions, their ratings and the pictures they show. A room deleted takes them all; an account deleted leaves its
// propositions (« un ancien joueur ») and takes its ratings. Averages and counts are read, never kept.
import type { Mention, RichDoc } from '@slopesque/shared';
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { accounts, media, messages, rooms } from './schema.js';

/** What a proposition keeps of its document (a chat document's data, without participants: no « @activity »): the
 *  document, its members' mentions where they stand in its text (docText). Its pictures are proposal_media's. */
export interface ProposalData {
  doc: RichDoc;
  mentions?: Mention[];
}

const at = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

/** A proposition: its title (the document's, for the order, the console and the CSV), its document, the chat line
 *  that announced it (null once the chat's 30 days took it), and its edit opened by its author (message-edit.ts). */
export const proposals = pgTable(
  'proposals',
  {
    id: serial('id').primaryKey(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').references(() => accounts.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    data: jsonb('data').$type<ProposalData>().notNull(),
    messageId: bigint('message_id', { mode: 'number' }).references(() => messages.id, { onDelete: 'set null' }),
    createdAt: at('created_at'),
    editedAt: timestamp('edited_at', { withTimezone: true }),
    editOpenedAt: timestamp('edit_opened_at', { withTimezone: true }),
  },
  t => [index('proposals_room').on(t.roomId, t.id)],
);

/** A player's rating of a proposition (0 to 10, in half-crowns), one each, changed at any time. */
export const proposalRatings = pgTable(
  'proposal_ratings',
  {
    proposalId: integer('proposal_id')
      .notNull()
      .references(() => proposals.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    value: smallint('value').notNull(),
    at: at('at'),
  },
  t => [
    primaryKey({ columns: [t.proposalId, t.accountId] }),
    check('proposal_ratings_value', sql`${t.value} between 0 and 10`),
  ],
);

/** A picture a proposition shows, by its document's `ref` (an image: its media's id; a sticker: the sticker's id): kept
 *  while referenced (media/sweep.ts), a sticker still shown once removed from the room's library. */
export const proposalMedia = pgTable(
  'proposal_media',
  {
    proposalId: integer('proposal_id')
      .notNull()
      .references(() => proposals.id, { onDelete: 'cascade' }),
    ref: text('ref').notNull(),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
  },
  t => [primaryKey({ columns: [t.proposalId, t.ref] }), index('proposal_media_media').on(t.mediaId)],
);
