// The polls of the chat (openspec: add-poll-app, remove-poll-activity): posted by any player (`poll:post`: its own
// duration, secret and minimum of votes); answered there once by any member of the room; closed by its clock, by every
// expected voter's answer (the members active within the week), or by its author (him only, who also breaks a tie);
// validated when its minimum is reached. Kept with their message: the open ones are armed again when the server
// starts — not tied to the room being in memory (a room nobody came back to has its polls closed on time), nor to the
// former Sondage activity (a poll it continued in the chat is a poll like any other). Each player gets his own view of
// a poll's message (his own answer).
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { Poll } from '@slopesque/engines';
import type { Intent, MessageView, PollAnswer } from '@slopesque/shared';
import { DB, type Db } from '../../db/db.module.js';
import { messages } from '../../db/schema.js';
import type { StoredChatPoll } from '../../db/schema.js';
import { MessageStore } from '../../messages/message-store.service.js';
import { UserError } from '../../errors.js';
import { RoomEvents } from '../../rooms/room-events.js';
import { RoomMembers } from '../../rooms/room-members.service.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { PollDrafts } from './poll-drafts.service.js';
import { pollData, pollMessageFor, storedPoll } from './poll-view.js';

/** The pause before a chat poll whose closing failed is closed again. */
const RETRY_MS = 10_000;

interface OpenPoll {
  roomId: string;
  cp: StoredChatPoll;
  timer: NodeJS.Timeout | null;
}

/** Every expected voter answered: the members active within the week (connected, or seen less than 7 days ago; its
 *  author and the spectators among them). Reaching the minimum does not close a poll: only this, the clock, or its
 *  author. */
export const everyoneAnswered = (expected: readonly string[], answers: Record<string, PollAnswer>) =>
  expected.length > 0 && expected.every(id => id in answers);

/** « Sondage « … » terminé : 3 réponses, validé… », or the votes it missed. */
export function closedLine(cp: StoredChatPoll) {
  const n = Object.keys(cp.answers).length;
  const verdict = n >= cp.min ? 'validé' : `non validé, il a manqué des votes (${n} sur ${cp.min})`;
  return `Sondage « ${cp.poll.question} » terminé : ${n} réponse${n > 1 ? 's' : ''}, ${verdict} ; les résultats sont dans le chat.`;
}

@Injectable()
export class ChatPolls implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger('Sondage du chat');
  /** The open polls, by their message's id. */
  private readonly open = new Map<number, OpenPoll>();

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: MessageStore,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly voice: RoomVoice,
    private readonly members: RoomMembers,
    private readonly drafts: PollDrafts,
  ) {}

  /** A poll's message shows each reader his own view of it (pollData), in every page and join. */
  onModuleInit() {
    this.chat.showKind('poll', pollData);
  }

  /** The polls still open in any room: their clock again (closed at once if their time ran out meanwhile). */
  async onApplicationBootstrap() {
    const open = sql`coalesce((${messages.data}->'chatPoll'->>'closed')::boolean, true) = false`;
    const rows = await this.db
      .select({ id: messages.id, roomId: messages.roomId, data: messages.data })
      .from(messages)
      .where(and(eq(messages.kind, 'poll'), open));
    for (const m of rows) this.arm(m.roomId, m.id, storedPoll(m.data!.chatPoll!));
  }

  /** The server stops: no chat poll's clock runs any more. */
  onModuleDestroy() {
    for (const e of this.open.values()) clearTimeout(e.timer ?? undefined);
  }

  /** A player posts a poll in the chat: its minimum fixed now (by default half of the players online, rounded up). */
  async post(rt: RoomRt, me: string, v: Intent<'poll:post'>) {
    const poll = await this.drafts.build(rt, v);
    const active = (await this.members.active(rt)).length;
    const min = Poll.minVotes(v.min, this.rooms.connected(rt).length, active);
    await this.drafts.keep(v, v.seconds * 1000);
    const deadline = Date.now() + v.seconds * 1000;
    const cp = { poll, author: me, secret: v.secret, seconds: v.seconds, deadline, min, answers: {} };
    return { id: await this.start(rt, { ...cp, closed: false, outcome: null }) };
  }

  /** A poll's message (in its author's name), answered from now on in the chat: its id. */
  private async start(rt: RoomRt, cp: StoredChatPoll) {
    const { id, message } = await this.chat.sendPoll(rt.room.id, cp);
    this.arm(rt.room.id, id, cp);
    await this.emit(rt, 'message-added', message, cp);
    return id;
  }

  /** An answer: any member of the room, once; closed when every expected voter answered (members active within the
   *  week, read now: one who came back is expected). */
  async answer(rt: RoomRt, me: string, id: number, answer: PollAnswer) {
    const e = this.of(rt, id);
    if (!e || e.cp.closed) throw new UserError('Ce sondage est fermé.');
    if (me in e.cp.answers) throw new UserError('Tu as déjà répondu.');
    if (!Poll.validAnswer(e.cp.poll, answer)) throw new UserError('Réponse invalide.');
    e.cp.answers[me] = answer;
    await this.save(id, e);
    if (everyoneAnswered(await this.members.active(rt), e.cp.answers)) await this.close(id);
  }

  /** Its author ends it now (nobody else, not even the room's host). */
  async end(rt: RoomRt, me: string, id: number) {
    const e = this.of(rt, id);
    if (!e || e.cp.closed) throw new UserError('Ce sondage est déjà fermé.');
    if (me !== e.cp.author) throw new UserError('Seul son auteur peut terminer ce sondage.');
    await this.close(id);
  }

  /** An open poll of this room (never another room's). */
  private of(rt: RoomRt, id: number) {
    const e = this.open.get(id);
    return e?.roomId === rt.room.id ? e : undefined;
  }

  private arm(roomId: string, id: number, cp: StoredChatPoll, ms = Math.max(0, cp.deadline - Date.now())) {
    const timer = setTimeout(() => void this.closeFromTimer(id), ms);
    this.open.set(id, { roomId, cp, timer });
  }

  /** The end of the time, from its timer: a failure is logged (never thrown out of the timer), and a poll still open
   *  (its message not rewritten) is closed again a little later; its author may also end it. */
  private async closeFromTimer(id: number) {
    try {
      await this.close(id);
    } catch (err) {
      const e = this.open.get(id),
        error = err instanceof Error ? err : new Error(String(err));
      this.log.error(`the chat poll ${id} close failed: ${error.message}`, error.stack);
      if (e && !e.cp.closed) this.arm(e.roomId, id, e.cp, RETRY_MS);
    }
  }

  /** Its message rewritten, each player told as he may see it; false when the message is gone (its room deleted). */
  private async save(id: number, e: OpenPoll) {
    const message = await this.chat.updatePoll(id, e.cp);
    const rt = this.rooms.get(e.roomId);
    if (message && rt) await this.emit(rt, 'message-updated', message, e.cp);
    return !!message;
  }

  private emit(rt: RoomRt, type: 'message-added' | 'message-updated', message: MessageView, cp: StoredChatPoll) {
    return this.events.emitEach(rt, me => ({ type, message: pollMessageFor(message, cp, me) }));
  }

  /** Closed: its outcome counted (a tie broken by its author's answer), validated or not, shown in its message; the
   *  room told in the chat. */
  private async close(id: number) {
    const e = this.open.get(id);
    if (!e || e.cp.closed) return;
    if (e.timer) clearTimeout(e.timer);
    const before = e.cp.outcome;
    e.cp.closed = true;
    e.cp.outcome = Poll.outcome({ ...e.cp.poll, answers: e.cp.answers }, e.cp.author ?? '');
    let kept: boolean;
    try {
      kept = await this.save(id, e);
    } catch (err) {
      e.cp.closed = false; // not closed after all: still open, to be closed again
      e.cp.outcome = before;
      throw err;
    }
    this.open.delete(id);
    if (kept) await this.say(e, closedLine(e.cp));
  }

  /** A line of the room in the chat: sent to it when it is in memory, else only written (read when someone comes). */
  private async say(e: OpenPoll, text: string) {
    const rt = this.rooms.get(e.roomId);
    if (rt) await this.voice.say(rt, text, true);
    else await this.chat.send({ roomId: e.roomId, authorId: null, text, kind: 'system' });
  }
}
