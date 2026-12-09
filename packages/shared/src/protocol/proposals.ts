// The Propositions (openspec: add-proposals-app): the room's small forum, each proposition a Texte riche document
// that the players rate in crowns (0 to 10). Every intent runs in a room. The others' average is sent only to a player
// who rated (rule 4: engines' ratingOf); `proposal:export` alone carries every average (decision 11).
import { Proposals } from '@slopesque/engines';
import { z } from 'zod';
import { rowId } from './common.js';
import type { Mention } from '../mentions.js';
import { richDoc, type DocRootBlock, type RichDoc } from '../rich-doc.js';
import type { DocPicture } from './doc.js';

/** A rating's greatest value, in half-crowns (10: five crowns). */
export const RATING_MAX = Proposals.RATING_MAX;
/** A room keeps this many propositions at most; one more is refused. */
export const PROPOSALS_PER_ROOM = 200;
/** The list's page: `proposal:list` answers this many cards at most. */
export const PROPOSALS_PAGE = 20;

/** What a player may know of a proposition's ratings: the count always, the rest once he rated (see ratingOf). */
export type ProposalRating = Proposals.Rating;

/** A card's thumbnail: its first picture, shown still (`animated`: it may move; a GIF is its provider's link). */
export interface ProposalThumbnail {
  src: string;
  animated: boolean;
}

/** A proposition as the list shows it (the card): its first lines (`cardBlocks`) with the pictures those need, its
 *  thumbnail, the mentions of its document, and my view of its ratings. `author`: the author's account id, as
 *  `MessageView.from` (null: a deleted account); `title` is the document's title (required, never empty). */
export interface ProposalCardView {
  id: number;
  author: string | null;
  at: number;
  editedAt: number | null;
  title: string;
  cardBlocks: DocRootBlock[];
  thumbnail: ProposalThumbnail | null;
  pictures: Record<string, DocPicture | null>;
  mentions: Mention[];
  rating: ProposalRating;
}

/** A proposition read in full: its card, and its whole document (`pictures` then are all of the document's). */
export interface ProposalView extends ProposalCardView {
  doc: RichDoc;
}

/** One line of the CSV export. `average` and `count` are every proposition's, rated by me or not (decision 11, the
 *  deliberate exception to rule 4); `text` is the document's plain text without its title; `imageCount` its media. */
export interface ProposalExportRow {
  id: number;
  title: string;
  author: string | null;
  at: number;
  editedAt: number | null;
  text: string;
  imageCount: number;
  links: string[];
  count: number;
  average: number | null;
  mine: number | null;
}

/** The `data` of the chat line « Léa a publié une proposition » (a message of kind `proposal`): the title as published,
 *  and the mentions written in the text (where they stand in it). */
export interface ProposalMessageData {
  proposal: { id: number; title: string };
  mentions: Mention[];
}

/** The room's `proposal` event (not numbered, like `effect`: a missed one is not replayed — a reconnection reloads the
 *  first page). `rated` is made for each player, as he may see it. */
export type ProposalEvent =
  | { type: 'added' | 'edited'; card: ProposalCardView }
  | { type: 'removed'; id: number }
  | { type: 'rated'; id: number; rating: ProposalRating };

export const proposalsIntents = {
  /** One page of the room's propositions in the order `sort`. `offset`: null for the first page, else how many cards
   *  of that order the client already holds (an offset: the order is computed for me, so no card can mark the page);
   *  a card shifted by a new one is seen twice, which the client drops by `id`. */
  'proposal:list': z.object({ sort: z.enum(['date', 'crowns']), offset: rowId.nullable() }),
  'proposal:get': z.object({ id: rowId }),
  'proposal:post': z.object({ doc: richDoc }),
  /** My proposition's edit opened: the server notes when, and answers until when it accepts the save. */
  'proposal:start-edit': z.object({ id: rowId }),
  'proposal:edit': z.object({ id: rowId, doc: richDoc }),
  'proposal:remove': z.object({ id: rowId }),
  /** My rating (a whole number, 0 to RATING_MAX), changeable at any time; the author may rate his own. */
  'proposal:rate': z.object({ id: rowId, value: z.number().int().min(0).max(RATING_MAX) }),
  'proposal:export': z.object({}),
} as const;

export interface ProposalsResults {
  /** `total`: how many propositions the room has (the list's count, whatever the page). */
  'proposal:list': { items: ProposalCardView[]; more: boolean; total: number };
  'proposal:get': ProposalView;
  'proposal:post': { id: number };
  /** Until when (ms, the server's clock) the save is accepted. */
  'proposal:start-edit': { until: number };
  'proposal:edit': null;
  'proposal:remove': null;
  'proposal:rate': ProposalRating;
  'proposal:export': { rows: ProposalExportRow[] };
}
