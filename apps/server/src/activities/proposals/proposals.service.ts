// The Propositions (openspec: add-proposals-app): the room's small forum. A player publishes a Texte riche document
// with a title (DocPrep: the images of the `proposal` usage, the members' mentions only), 200 at most per room; its
// author edits or deletes it as a document of the chat (message-edit.ts, `kind: 'doc'`); everyone rates it 0 to 10,
// at any time. Rule 4: every view a player gets carries his own view of the ratings (Proposals.ratingOf: the others'
// average only once he rated), the CSV export alone every average (decision 11). Published, it is announced in the
// chat by a line of its author (a message of kind `proposal`, its mentions notifying); deleted, the line goes too. The
// room hears of it outside the numbered events (`proposal`, as `fx`), each player as he may see it.
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { Proposals } from '@slopesque/engines';
import {
  docSaveCheck,
  DOC_EDIT_WINDOW,
  editCheck,
  type EditableMessage,
  mentionsOf,
  PROPOSALS_PAGE,
  PROPOSALS_PER_ROOM,
  type ProposalEvent,
  type RichDoc,
} from '@slopesque/shared';
import { MessageStore } from '../../messages/message-store.service.js';
import { DB, type Db } from '../../db/db.module.js';
import type { ProposalData } from '../../db/schema.js';
import { UserError } from '../../errors.js';
import { MediaService } from '../../media/media.service.js';
import { AdminNoticeBus } from '../../rooms/admin-notice-bus.js';
import { RoomEvents } from '../../rooms/room-events.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { DocPrep, type PreparedDoc } from '../richtext/doc-prep.service.js';
import * as store from './proposal-store.js';
import { cardView, exportRow, fullView, lineOf } from './proposal-views.js';

const GONE = "Cette proposition n'est plus disponible.";
const UNTITLED = 'Donne un titre à ta proposition.';
const FULL = `Ce salon a atteint ${PROPOSALS_PER_ROOM} propositions.`;
const LATE_EDIT = 'Cette proposition ne peut plus être modifiée.';
const LATE_DELETE = 'Cette proposition ne peut plus être supprimée.';
const NOT_MINE_EDIT = 'Tu ne peux modifier que tes propositions.';
const NOT_MINE_DELETE = 'Tu ne peux supprimer que tes propositions.';
/** The proposals' channel, outside the numbered events. */
const CHANNEL = 'proposal';

declare module '../../rooms/admin-notice-bus.js' {
  interface ConsoleNotices {
    /** The console removed a proposition (its chat line goes by its own `message-removed` notice). */
    'proposal-removed': { roomId: string; id: number };
  }
}

/** What the edit rule reads of a proposition: a document of its author (message-edit.ts). */
const asDoc = (row: store.ProposalRow): EditableMessage => ({
  from: row.authorId,
  kind: 'doc',
  at: row.createdAt.getTime(),
});

@Injectable()
export class ProposalsService implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly prep: DocPrep,
    private readonly chat: MessageStore,
    private readonly media: MediaService,
    private readonly events: RoomEvents,
    private readonly rooms: RoomRegistry,
    private readonly notices: AdminNoticeBus,
  ) {}

  onModuleInit() {
    this.notices.on('proposal-removed', ({ roomId, id }) => {
      const rt = this.rooms.get(roomId);
      if (rt) this.removed(rt, id, null);
    });
  }

  /** One page of the room's propositions in `sort`'s order for me (« Par couronnes »: mine rated first by average,
   *  then the others by date — an order never betrays a hidden average), from the `after`-th. */
  async list(rt: RoomRt, me: string, sort: 'date' | 'crowns', after: number | null) {
    const times = await store.proposalTimes(this.db, rt.room.id);
    const ratings = await store.ratingsOf(
      this.db,
      times.map(t => t.id),
    );
    const cards = times.map(t => ({
      id: t.id,
      at: t.createdAt.getTime(),
      rating: Proposals.ratingOf(ratings.get(t.id)!, me),
    }));
    const crowns = sort === 'crowns' ? Proposals.crownsOrder(cards) : null;
    const ordered = crowns ? [...crowns.rated, ...crowns.unrated] : Proposals.dateOrder(cards);
    const from = after ?? 0,
      page = ordered.slice(from, from + PROPOSALS_PAGE);
    const ids = page.map(c => c.id);
    const rows = new Map((await store.proposalRows(this.db, ids)).map(r => [r.id, r]));
    const pictures = await store.picturesOf(this.db, ids);
    const items = page
      .filter(c => rows.has(c.id)) // deleted meanwhile
      .map(c => cardView(rows.get(c.id)!, pictures.get(c.id)!, this.shown, c.rating));
    return { items, more: from + PROPOSALS_PAGE < ordered.length, total: ordered.length };
  }

  /** A proposition read in full. */
  async get(rt: RoomRt, me: string, id: number) {
    const row = await this.found(rt, id);
    const values = (await store.ratingsOf(this.db, [id])).get(id)!;
    const pictures = (await store.picturesOf(this.db, [id])).get(id)!;
    return fullView(row, pictures, this.shown, Proposals.ratingOf(values, me));
  }

  /** My proposition published: kept, announced in the chat, at the top of everyone's list. */
  async post(rt: RoomRt, me: string, raw: RichDoc) {
    const title = this.titleOf(raw);
    if ((await store.proposalCount(this.db, rt.room.id)) >= PROPOSALS_PER_ROOM) throw new UserError(FULL);
    const prepared = await this.prepare(rt, me, raw);
    const row = await store.insertProposal(this.db, rt.room.id, me, title, this.dataOf(prepared));
    // written, then counted: two players publishing at once can't pass the limit
    if ((await store.proposalCount(this.db, rt.room.id)) > PROPOSALS_PER_ROOM) {
      await store.removeProposal(this.db, row.id);
      throw new UserError(FULL);
    }
    await store.setPictures(this.db, row.id, prepared.pictures);
    await this.media.hold(prepared.images);
    const line = lineOf(row.id, title, this.mentioned(prepared, me));
    const message = await this.chat.send({
      roomId: rt.room.id,
      authorId: me,
      text: line.text,
      kind: 'proposal',
      data: line.data,
    });
    await store.setLine(this.db, row.id, message.id);
    this.events.emit(rt, { type: 'message', message });
    await this.emitCard(rt, 'added', row);
    return { id: row.id };
  }

  /** My proposition's edit opened: within its 15 minutes, noted now (the save accepted 15 minutes from now); after
   *  them, an opening still running is given back as it is. */
  async open(rt: RoomRt, me: string, id: number) {
    const row = await this.mine(rt, me, id, NOT_MINE_EDIT);
    const now = Date.now(),
      opened = row.editOpenedAt?.getTime() ?? null;
    if (editCheck(asDoc(row), me, now) === 'ok') {
      await store.openEdit(this.db, id);
      return { until: now + DOC_EDIT_WINDOW };
    }
    if (opened !== null && now - opened < DOC_EDIT_WINDOW) return { until: opened + DOC_EDIT_WINDOW };
    throw new UserError(LATE_EDIT);
  }

  /** My proposition saved: everyone gets it in its place, its ratings kept; its chat line unchanged (the title
   *  published). The same document: nothing. */
  async edit(rt: RoomRt, me: string, id: number, raw: RichDoc) {
    const row = await this.mine(rt, me, id, NOT_MINE_EDIT);
    if (docSaveCheck(asDoc(row), me, Date.now(), row.editOpenedAt?.getTime() ?? null) !== 'ok')
      throw new UserError(LATE_EDIT);
    const title = this.titleOf(raw);
    const prepared = await this.prepare(rt, me, raw);
    const data = this.dataOf(prepared);
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    if (same(data.doc, row.data.doc) && same(mentionsOf(data), mentionsOf(row.data))) return null;
    const saved = await store.saveProposal(this.db, id, title, data);
    await store.setPictures(this.db, id, prepared.pictures);
    await this.media.hold(prepared.images);
    await this.emitCard(rt, 'edited', saved);
    return null;
  }

  /** My proposition deleted within its 15 minutes, with its ratings and its chat line (its pictures freed). */
  async delete(rt: RoomRt, me: string, id: number) {
    const row = await this.mine(rt, me, id, NOT_MINE_DELETE);
    if (editCheck(asDoc(row), me, Date.now()) !== 'ok') throw new UserError(LATE_DELETE);
    const gone = await store.removeProposal(this.db, id);
    if (!gone) throw new UserError(GONE);
    this.removed(rt, id, gone.messageId);
    return null;
  }

  /** A proposition removed, by its author or by the console (whose chat line has its own notice: no `messageId`): its card
   *  and its chat line, for everyone. */
  private removed(rt: RoomRt, id: number, messageId: number | null) {
    this.events.send(rt, CHANNEL, { type: 'removed', id });
    if (messageId !== null) this.events.emit(rt, { type: 'message-removed', id: messageId });
  }

  /** My rating (or my new one; its value checked by the intent's schema: a whole number, 0 to 10): my view of the ratings; each player gets his own (the count, the average if he rated). */
  async rate(rt: RoomRt, me: string, id: number, value: number) {
    await this.found(rt, id);
    const values = await store.rate(this.db, id, me, value);
    await this.events.sendEach(rt, CHANNEL, (who): ProposalEvent => ({
      type: 'rated',
      id,
      rating: Proposals.ratingOf(values, who),
    }));
    return Proposals.ratingOf(values, me);
  }

  /** Every proposition of the room for the CSV, the most recent first: every average and count (decision 11). */
  async export(rt: RoomRt, me: string) {
    const rows = await store.roomProposals(this.db, rt.room.id);
    const ratings = await store.ratingsOf(
      this.db,
      rows.map(r => r.id),
    );
    return { rows: rows.map(r => exportRow(r, ratings.get(r.id)!, me)) };
  }

  private readonly shown = (row: store.MediaRow) => this.media.shown(row);

  /** A proposition's card for each player, with his own view of its ratings. */
  private async emitCard(rt: RoomRt, type: 'added' | 'edited', row: store.ProposalRow) {
    const values = (await store.ratingsOf(this.db, [row.id])).get(row.id)!;
    const pictures = (await store.picturesOf(this.db, [row.id])).get(row.id)!;
    await this.events.sendEach(rt, CHANNEL, (who): ProposalEvent => ({
      type,
      card: cardView(row, pictures, this.shown, Proposals.ratingOf(values, who)),
    }));
  }

  /** Its title: required. */
  private titleOf(doc: RichDoc) {
    const title = doc.title.trim();
    if (!title) throw new UserError(UNTITLED);
    return title;
  }

  /** The document checked as a proposition: its images of the `proposal` usage, no « @everyone » nor « @activity ». */
  private prepare(rt: RoomRt, me: string, raw: RichDoc) {
    return this.prep.prepare(rt, me, raw, { usage: 'proposal', special: false });
  }

  private dataOf({ doc, mentions }: PreparedDoc): ProposalData {
    return { doc, ...(mentions.mentions.length ? { mentions: mentions.mentions } : {}) };
  }

  /** The members its document mentions, each once, in their order, not its author: their names as written. */
  private mentioned({ text, mentions }: PreparedDoc, me: string) {
    const out = new Map<string, string>();
    for (const m of mentions.mentions)
      if ('id' in m && m.id !== me && !out.has(m.id)) out.set(m.id, text.slice(m.at + 1, m.at + m.len));
    return [...out].map(([id, name]) => ({ id, name }));
  }

  /** A proposition of this room. */
  private async found(rt: RoomRt, id: number) {
    const row = await store.findProposal(this.db, rt.room.id, id);
    if (!row) throw new UserError(GONE);
    return row;
  }

  /** My proposition of this room. */
  private async mine(rt: RoomRt, me: string, id: number, notMine: string) {
    const row = await this.found(rt, id);
    if (row.authorId !== me) throw new UserError(notMine);
    return row;
  }
}
