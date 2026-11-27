// A poll continued in the chat (openspec: chat-activity, Sondage continué dans le chat): the activity changed while it
// was open, so it became a message (its time and its answers kept), answered there by any player of the room, closed
// by its clock, by everyone's answer or by its host; its results shown in its message.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { Poll } from '@slopesque/engines';
import type { PollAnswer } from '@slopesque/shared';
import { DB, type Db } from '../../db/db.module.js';
import { messages } from '../../db/schema.js';
import { ChatService, type StoredChatPoll } from '../../chat/chat.service.js';
import { UserError } from '../../errors.js';
import { RoomEvents } from '../../rooms/room-events.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import { safely } from '../../rooms/safely.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { validAnswer } from './answers.js';

declare module '../../rooms/room-rt.js' {
  interface RoomSlots {
    chatPolls: Map<number, { cp: StoredChatPoll; timer: NodeJS.Timeout | null }>;
  }
}

/** The pause before a chat poll whose closing failed is closed again. */
const RETRY_MS = 10_000;

@Injectable()
export class ChatPolls {
  private readonly log = new Logger('Sondage du chat');

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: ChatService,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly voice: RoomVoice,
  ) {}

  init(rt: RoomRt) {
    rt.slots.chatPolls = new Map();
  }

  /** The polls continued in the chat, still open: their clock again (closed at once if their time ran out meanwhile). */
  async restore(rt: RoomRt) {
    const open = sql`coalesce((${messages.data}->'chatPoll'->>'closed')::boolean, true) = false`;
    for (const m of await this.db
      .select()
      .from(messages)
      .where(and(eq(messages.roomId, rt.room.id), eq(messages.kind, 'poll'), open))) {
      this.arm(rt, m.id, (m.data as { chatPoll: StoredChatPoll }).chatPoll);
    }
  }

  /** The poll's message (in its host's name), answered from now on in the chat. */
  async open(rt: RoomRt, cp: StoredChatPoll) {
    const row = await this.chat.sendPoll(rt.room.id, cp);
    this.arm(rt, row.id, cp);
    this.events.emit(rt, { type: 'message', message: row.message });
  }

  /** The server stops: no chat poll's clock runs any more. */
  onModuleDestroy() {
    for (const rt of this.rooms.all())
      for (const e of rt.slots.chatPolls?.values() ?? []) clearTimeout(e.timer ?? undefined);
  }

  private arm(rt: RoomRt, id: number, cp: StoredChatPoll, ms = Math.max(0, cp.deadline - Date.now())) {
    const timer = setTimeout(() => void this.closeFromTimer(rt, id), ms);
    rt.slots.chatPolls.set(id, { cp, timer });
  }

  /** The end of the time, from its timer: a failure is logged; a poll still open (its message not rewritten) is closed
   *  again a little later, its host may also end it. */
  private async closeFromTimer(rt: RoomRt, id: number) {
    const ok = await safely(this.log, this.rooms, rt, `the chat poll ${id} close`, () => this.close(rt, id));
    const e = rt.slots.chatPolls.get(id);
    if (!ok && e && !e.cp.closed && this.rooms.isLive(rt)) this.arm(rt, id, e.cp, RETRY_MS);
  }

  /** Its message rewritten (its answers kept; everyone sees who answered, not what, until it closes). */
  private async save(rt: RoomRt, id: number, cp: StoredChatPoll) {
    const message = await this.chat.updatePoll(id, cp);
    if (message) this.events.emit(rt, { type: 'message-updated', message });
  }

  /** An answer in the chat: any player of the room, once; closed when every connected player (but its host) answered. */
  async answer(rt: RoomRt, me: string, id: number, answer: PollAnswer) {
    const e = rt.slots.chatPolls.get(id);
    if (!e || e.cp.closed) throw new UserError('Ce sondage est fermé.');
    if (me in e.cp.answers) throw new UserError('Tu as déjà répondu.');
    if (!validAnswer(e.cp.poll, answer)) throw new UserError('Réponse invalide.');
    e.cp.answers[me] = answer;
    await this.save(rt, id, e.cp);
    const others = this.rooms.connected(rt).filter(x => x !== e.cp.host);
    if (others.length && others.every(x => x in e.cp.answers)) await this.close(rt, id);
  }

  /** Its host (or the room's) ends it now. */
  async end(rt: RoomRt, me: string, id: number) {
    const e = rt.slots.chatPolls.get(id);
    if (!e || e.cp.closed) throw new UserError('Ce sondage est déjà fermé.');
    if (me !== e.cp.host && me !== rt.room.hostId) throw new UserError("Seul l'hôte du sondage peut le terminer.");
    await this.close(rt, id);
  }

  /** Closed: its outcome counted, shown in its message. */
  private async close(rt: RoomRt, id: number) {
    const e = rt.slots.chatPolls.get(id);
    if (!e || e.cp.closed) return;
    if (e.timer) clearTimeout(e.timer);
    const before = e.cp.outcome;
    e.cp.closed = true;
    e.cp.outcome = Poll.outcome({ ...e.cp.poll, answers: e.cp.answers } as Poll.Poll, e.cp.host ?? '');
    try {
      await this.save(rt, id, e.cp);
    } catch (err) {
      e.cp.closed = false; // not closed after all: still open, to be closed again
      e.cp.outcome = before;
      throw err;
    }
    rt.slots.chatPolls.delete(id);
    const n = Object.keys(e.cp.answers).length;
    await this.voice.say(
      rt,
      `Sondage « ${e.cp.poll.question} » terminé : ${n} réponse${n > 1 ? 's' : ''}, les résultats sont dans le chat.`,
      true,
    );
  }
}
