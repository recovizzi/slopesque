// Votes launched from the chat (openspec: chat-activity, Votes dans le chat): one at a time per room, its message
// rewritten at each vote, decided at its end (2 minutes, or everyone voted); the votes a restart left open are
// cancelled at start. What an accepted vote does belongs to whoever launches its kind, registered in its onModuleInit:
// ActivitySwitch (activity), the card table (kick). /hote launches no vote (RoomHost); the messages of the host votes
// launched before stay readable (a closed vote's card reads its label and result, never its kind).
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { castVote, closeVote, startVote, type Vote, type VoteKind } from '@slopesque/engines';
import { ChatService } from '../chat/chat.service.js';
import { UserError } from '../errors.js';
import { RoomEvents } from './room-events.js';
import { RoomRegistry } from './room-registry.js';
import type { RoomRt } from './room-rt.js';
import { safely } from './safely.js';

type Outcome = (rt: RoomRt, v: Vote) => Promise<void>;

@Injectable()
export class Votes implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Votes');
  private readonly outcomes = new Map<VoteKind, Outcome>();

  constructor(
    private readonly chat: ChatService,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
  ) {}

  async onModuleInit() {
    await this.cancelOpen();
  }

  /** What an accepted vote of this kind does. */
  on(kind: VoteKind, outcome: Outcome) {
    this.outcomes.set(kind, outcome);
  }

  async launch(rt: RoomRt, v: Omit<Vote, 'yes' | 'no' | 'voters' | 'ends'>) {
    if (rt.vote) throw new UserError('Un vote est déjà en cours dans le chat : attends sa fin.');
    const vote = startVote(v, this.rooms.connected(rt));
    const row = await this.chat.sendVote(rt.room.id, v.by, vote);
    rt.vote = {
      id: row.id,
      v: vote,
      timer: setTimeout(() => void this.finishFromTimer(rt), Math.max(0, vote.ends - Date.now())),
    };
    this.events.emit(rt, { type: 'message', message: row.message });
    if (vote.yes.length === vote.voters.length) await this.finish(rt); // alone: decided at once
  }

  private async save(rt: RoomRt, id: number, v: Vote) {
    this.events.emit(rt, { type: 'message-updated', message: await this.chat.updateVote(id, v) });
  }

  async cast(rt: RoomRt, me: string, id: number, yes: boolean) {
    if (!rt.vote || rt.vote.id !== id) throw new UserError('Ce vote est terminé.');
    const r = castVote(rt.vote.v, me, yes);
    if (!r) throw new UserError("Tu ne votes pas : tu n'étais pas connecté à son lancement.");
    rt.vote.v = r.vote;
    await this.save(rt, id, r.vote);
    if (r.done) await this.finish(rt);
  }

  /** The end of the vote's time, from its timer: a failure is logged (the vote is cleaned up by `finish` anyway). */
  private finishFromTimer(rt: RoomRt) {
    return safely(this.log, this.rooms, rt, 'the vote finish', () => this.finish(rt));
  }

  /** The end of the vote (its 2 minutes, or everyone voted): the result, and what it changes. */
  private async finish(rt: RoomRt) {
    if (!rt.vote) return;
    const { id, timer, v: open } = rt.vote;
    clearTimeout(timer);
    rt.vote = null; // closed whatever happens next: a failure below never leaves a vote nobody can end
    const v = closeVote(open);
    await this.save(rt, id, v);
    if (v.result === 'yes') await this.outcomes.get(v.kind)?.(rt, v);
  }

  /** At start: the votes left open by a restart are cancelled, and it is said. */
  async cancelOpen() {
    await this.chat.cancelOpenVotes();
  }

  /** The server stops: no vote's clock runs any more. */
  onModuleDestroy() {
    for (const rt of this.rooms.all()) if (rt.vote) clearTimeout(rt.vote.timer);
  }
}
