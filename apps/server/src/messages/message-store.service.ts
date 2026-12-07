// The chat of a room (openspec: chat-activity, data-retention): messages kept 30 days, read by pages of 100 going up;
// a reply carries its quote (or says the quoted message is gone); reactions toggle.
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { and, desc, eq, gt, lt, lte, sql } from 'drizzle-orm';
import {
  HOUR,
  LONGEST_EDIT,
  LIMITS,
  RETENTION,
  type ChatPage,
  type GifRef,
  type LinkPreview,
  type MentionData,
  type MessageKind,
  type VoteMessageData,
  type MessageView,
  type Quote,
} from '@slopesque/shared';
import type { Vote } from '@slopesque/engines';
import { DB, type Db } from '../db/db.module.js';
import { messages, reactions, type MessageData, type StoredChatPoll } from '../db/schema.js';
import { MediaService, type MediaRow } from '../media/media.service.js';
import { RoomStore } from '../rooms/room-store.service.js';
import { messageView, quote, type CreditData, type Row } from './message-views.js';
import { viewsOf } from './view-batch.js';
import { rewrittenSince } from './rewritten.js';

/** What a player writes with a picture or a GIF: the message it answers, the text, its data (the mentions). */
export interface Post {
  replyTo: number | null;
  text: string;
  data: MessageData | null;
}

/** A line to write: the room, its author, its text, and what it answers, its kind, its scope and its data. */
export interface SendOptions {
  roomId: string;
  authorId: string | null;
  text: string;
  replyTo?: number | null;
  kind?: MessageView['kind'];
  scope?: string | null;
  data?: MessageData | null;
}

@Injectable()
export class MessageStore implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Chat');
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly media: MediaService,
    private readonly store: RoomStore,
  ) {}

  onModuleInit() {
    void this.purge();
    this.timer = setInterval(() => void this.purge(), HOUR);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Deletes the messages older than 30 days (every hour; idempotent). */
  async purge() {
    try {
      const gone = await this.db
        .delete(messages)
        .where(lt(messages.createdAt, new Date(Date.now() - RETENTION.messages)))
        .returning({ id: messages.id });
      if (gone.length) this.log.log(`purge : ${gone.length} message(s) de plus de 30 jours supprimé(s)`);
      return gone.length;
    } catch (e) {
      this.log.warn(`purge impossible : ${(e as Error).message}`);
      return 0;
    }
  }

  /** The page of messages before `before` (the most recent ones without it), oldest first. */
  async page(roomId: string, roomCreatedAt: Date, me: string, before?: number): Promise<ChatPage> {
    const rows = await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.roomId, roomId), before ? lt(messages.id, before) : undefined))
      .orderBy(desc(messages.id))
      .limit(LIMITS.chatPage + 1);
    const hasMore = rows.length > LIMITS.chatPage;
    const list = rows.slice(0, LIMITS.chatPage).reverse();
    const views = await this.views(list, me);
    const old = Date.now() - roomCreatedAt.getTime() > RETENTION.messages;
    return { messages: views, hasMore, start: hasMore ? null : old ? 'purged' : 'begin', since: null };
  }

  /** A join with the device's last message: what came after it, and the messages it kept refreshed — its last
   *  `chatRefresh` ones (reactions, votes), all those written within LONGEST_EDIT before its last one (add-message-edit,
   *  add-richtext-app: only these can have been edited since), the older ones the server rewrote since (add-stickers-app: the device
   *  replaces them by id) —, or the last page when too much came since or lies in that window (it starts again). */
  async since(roomId: string, roomCreatedAt: Date, me: string, after: number): Promise<ChatPage> {
    const fresh = await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.roomId, roomId), gt(messages.id, after)))
      .orderBy(desc(messages.id))
      .limit(LIMITS.chatPage + 1);
    if (fresh.length > LIMITS.chatPage) return this.page(roomId, roomCreatedAt, me);
    const kept = await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.roomId, roomId), lte(messages.id, after)))
      .orderBy(desc(messages.id))
      .limit(LIMITS.chatPage + 1);
    const last = kept[0]?.createdAt.getTime() ?? 0;
    const editable = kept.filter(m => m.createdAt.getTime() > last - LONGEST_EDIT).length;
    if (editable > LIMITS.chatPage) return this.page(roomId, roomCreatedAt, me);
    const refreshed = kept.slice(0, Math.max(LIMITS.chatRefresh, editable));
    // fewer than asked for: the room's whole chat; the older ones the server rewrote since come too (add-stickers-app)
    const since = refreshed.length < kept.length ? refreshed[refreshed.length - 1]!.id - 1 : 0;
    const rewritten = since ? await rewrittenSince(this.db, roomId, after, since) : [];
    const list = [...fresh, ...refreshed, ...rewritten].reverse();
    return { messages: await this.views(list, me), hasMore: false, start: null, since };
  }

  /** The messages as `me` sees them (his own answer to a chat poll); null: a view sent to everyone, never a poll's. */
  views(list: Row[], me: string | null): Promise<MessageView[]> {
    return viewsOf(this.db, this.media, list, me);
  }

  view(m: Row, reactions: Record<string, string[]> = {}, reply: Quote | null = null, pic?: MediaRow): MessageView {
    return messageView(m, reactions, reply, pic && this.media.shown(pic), null);
  }

  /** A picture sent in the chat (an image or a sticker), or a GIF (a link to its provider). */
  async sendMedia(roomId: string, authorId: string, kind: 'image' | 'sticker', pic: MediaRow, p: Post) {
    const m = await this.insert({ roomId, authorId, kind: 'media', mediaId: pic.id, mediaKind: kind, ...p });
    return this.withQuote(roomId, m, pic);
  }
  async sendGif(roomId: string, authorId: string, gif: GifRef, p: Post) {
    return this.withQuote(roomId, await this.insert({ roomId, authorId, kind: 'media', mediaKind: 'gif', gif, ...p }));
  }
  /** A message written: its row. */
  private async insert(values: typeof messages.$inferInsert) {
    return (await this.db.insert(messages).values(values).returning())[0]!;
  }
  private async withQuote(roomId: string, m: Row, pic?: MediaRow) {
    await this.store.touch(roomId);
    let q: Quote | null = null;
    if (m.replyTo !== null) {
      const [t] = await this.db
        .select()
        .from(messages)
        .where(and(eq(messages.id, m.replyTo), eq(messages.roomId, roomId)));
      q = quote(m.replyTo, t);
    }
    return this.view(m, {}, q, pic);
  }

  /** The link preview of `text` arrived: kept in the message, unless its text was edited meanwhile (a preview of
   *  another link). */
  async setPreview(id: number, preview: LinkPreview, text: string) {
    const [m] = await this.db.select().from(messages).where(eq(messages.id, id));
    if (!m || m.text !== text) return null;
    const [u] = await this.db
      .update(messages)
      .set({ data: { ...(m.data ?? {}), preview } })
      .where(eq(messages.id, id))
      .returning();
    return (await this.views([u!], null))[0]!;
  }

  /** A line of the chat: its view (`authorId` null: the room speaks; `scope`: a game's line, shown during its session). */
  async send(o: SendOptions) {
    const { roomId, authorId, text, replyTo = null, kind = 'text', scope = null, data = null } = o;
    return this.withQuote(roomId, await this.insert({ roomId, authorId, text, replyTo, kind, scope, data }));
  }

  /** A message of this room, as stored (undefined: none, or another room's). */
  async find(roomId: string, id: number): Promise<Row | undefined> {
    const [m] = await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.id, id), eq(messages.roomId, roomId)));
    return m;
  }

  /** A player's message edited by its author (openspec: add-message-edit): its new text and mentions replace the old
   *  ones, with the participants frozen for an « @activity » (no earlier version kept), its preview kept only when
   *  `keepPreview` (the same first link), the edit's time set. `removeMedia`: its picture taken off — a text, or with no
   *  text the line `removed`; a chat image no other message shows deleted, row and file; a sticker or a GIF detached. */
  async edit(m: Row, text: string, mentioned: MentionData, keepPreview: boolean, removeMedia = false) {
    const { mentions: _old, participants: _frozen, preview, ...rest } = m.data ?? {};
    const data: MessageData = { ...rest, ...(mentioned.mentions.length ? mentioned : {}) };
    if (keepPreview && preview) data.preview = preview;
    const kind: MessageKind = text ? 'text' : 'removed',
      removal = removeMedia ? { kind, mediaId: null, gif: null, mediaKind: text ? null : m.mediaKind } : {};
    const [u] = await this.db
      .update(messages)
      .set({ text, data: Object.keys(data).length ? data : null, editedAt: new Date(), ...removal })
      .where(eq(messages.id, m.id))
      .returning();
    const pic = removeMedia && m.mediaKind === 'image' ? m.mediaId : null;
    if (pic && !(await this.db.$count(messages, eq(messages.mediaId, pic)))) await this.media.discard(pic);
    return { message: (await this.views([u!], null))[0]!, quote: quote(u!.id, u) };
  }

  /** A Texte riche document (openspec: add-richtext-app): its message, in its author's name, its whole text and its
   *  data (the document, its mentions); its view. */
  async sendDoc(roomId: string, authorId: string, text: string, data: MessageData) {
    const m = await this.insert({ roomId, authorId, kind: 'doc', text, data });
    await this.store.touch(roomId);
    return (await this.views([m], null))[0]!;
  }
  /** Its author opened its edit now (the save is accepted 15 minutes from then). */
  async openDoc(id: number) {
    await this.db.update(messages).set({ editOpenedAt: new Date() }).where(eq(messages.id, id));
  }
  /** Its author saved it: its text and data replaced, its edit's time set; its view and the quote its replies show. */
  async editDoc(id: number, text: string, data: MessageData) {
    const [u] = await this.db
      .update(messages)
      .set({ text, data, editedAt: new Date() })
      .where(eq(messages.id, id))
      .returning();
    return { message: (await this.views([u!], null))[0]!, quote: quote(u!.id, u) };
  }

  /** A /credit-social line: no author, no text, the change in its data (who gave it, to whom, how much, its tier and
   *  words). */
  async sendCredit(roomId: string, credit: CreditData) {
    return this.view(await this.insert({ roomId, authorId: null, kind: 'credit', data: credit }));
  }

  /** A vote's message, in the name of who launched it: its id (the vote rewrites it) and its view. */
  async sendVote(roomId: string, authorId: string, vote: Vote) {
    const m = await this.insert({ roomId, authorId, kind: 'vote', data: { vote } satisfies VoteMessageData });
    return { id: m.id, message: this.view(m) };
  }

  /** A vote's message rewritten (its votes, then its result): its view. */
  async updateVote(id: number, vote: Vote) {
    return this.view((await this.rewrite(id, { vote }))!);
  }

  private async rewrite(id: number, data: Row['data']) {
    return (await this.db.update(messages).set({ data }).where(eq(messages.id, id)).returning())[0];
  }

  /** The votes a restart left open are cancelled (their message rewritten), and it is said in each room. */
  async cancelOpenVotes() {
    const open = await this.db
      .select()
      .from(messages)
      .where(sql`${messages.kind} = 'vote' and ${messages.data}->'vote'->>'result' is null`);
    for (const m of open) {
      const vote: Vote = { ...m.data!.vote!, result: 'cancelled' };
      await this.rewrite(m.id, { vote });
      await this.send({
        roomId: m.roomId,
        authorId: null,
        text: 'Le serveur a redémarré : vote annulé.',
        kind: 'system',
      });
    }
  }

  /** A chat poll's message rewritten (its answers kept): its view for everyone (reactions, quote; its poll as nobody's
   *  own: see pollMessageFor), null when the message is gone. */
  async updatePoll(id: number, cp: StoredChatPoll) {
    const row = await this.rewrite(id, { chatPoll: cp });
    return row ? (await this.views([row], null))[0]! : null;
  }

  /** A poll of the chat: its message, in its author's name, the question as its text. */
  async sendPoll(roomId: string, cp: StoredChatPoll) {
    const m = await this.insert({
      roomId,
      authorId: cp.author,
      kind: 'poll',
      text: cp.poll.question,
      data: { chatPoll: cp },
    });
    return { id: m.id, message: this.view(m) };
  }

  /** Adds my reaction, or removes it when I had it; the message's reactions after. */
  async react(roomId: string, id: number, accountId: string, emoji: string) {
    const [m] = await this.db
      .select({ id: messages.id })
      .from(messages)
      .where(and(eq(messages.id, id), eq(messages.roomId, roomId)));
    if (!m) return null;
    const removed = await this.db
      .delete(reactions)
      .where(and(eq(reactions.messageId, id), eq(reactions.accountId, accountId), eq(reactions.emoji, emoji)))
      .returning();
    if (!removed.length)
      await this.db.insert(reactions).values({ messageId: id, accountId, emoji }).onConflictDoNothing();
    const all = await this.db.select().from(reactions).where(eq(reactions.messageId, id)).orderBy(reactions.at);
    const r: Record<string, string[]> = {};
    for (const x of all) (r[x.emoji] ??= []).push(x.accountId);
    return r;
  }
}
