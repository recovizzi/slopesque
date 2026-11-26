// The host of a room (openspec: game-session): the first player of a new room; the role given by the host, taken
// with /hote when the host is gone, or by a vote of the room (its outcome registered here).
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Account } from '../accounts/accounts.service.js';
import { DB, type Db } from '../db/db.module.js';
import { rooms } from '../db/schema.js';
import { UserError } from '../errors.js';
import { RoomEvents } from './room-events.js';
import { RoomMembers } from './room-members.service.js';
import type { RoomRt } from './room-rt.js';
import { RoomVoice } from './room-voice.service.js';
import { Votes } from './votes.service.js';

@Injectable()
export class RoomHost implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly events: RoomEvents,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
    private readonly votes: Votes,
  ) {}

  onModuleInit() {
    this.votes.on('host', async (rt, v) => {
      if (!v.target) return;
      await this.set(rt, v.target);
      await this.voice.say(rt, `${await this.members.nameOf(rt, v.target)} devient l'hôte (vote accepté).`, true);
    });
  }

  async set(rt: RoomRt, to: string) {
    await this.db.update(rooms).set({ hostId: to }).where(eq(rooms.id, rt.room.id));
    rt.room = { ...rt.room, hostId: to };
    this.events.emit(rt, { type: 'host', hostId: to });
  }

  async give(rt: RoomRt, me: string, to: string) {
    if (rt.room.hostId !== me) throw new UserError("Seul l'hôte peut donner son rôle.");
    const [target] = await this.members.list(rt, to);
    if (!target) throw new UserError("Ce joueur n'est pas dans le salon.");
    await this.set(rt, to);
    await this.voice.say(rt, `${target.name} devient l'hôte.`, true);
  }

  /** /hote: the host already; the host away for 5 min or more (or gone): the role at once; else a vote. */
  async ask(rt: RoomRt, me: Account): Promise<'already' | 'taken' | 'vote'> {
    if (rt.room.hostId === me.id) return 'already';
    const [host] = rt.room.hostId ? await this.members.list(rt, rt.room.hostId) : [];
    if (!host || host.presence === 'gone') {
      await this.set(rt, me.id);
      const mins = host?.awaySince ? Math.floor((Date.now() - host.awaySince) / 60_000) : 0;
      const why = host ? `${host.name} n'était plus là depuis ${mins} min` : "l'hôte avait quitté le salon";
      await this.voice.say(rt, `${me.name} devient l'hôte : ${why}.`, true);
      return 'taken';
    }
    await this.votes.launch(rt, {
      kind: 'host',
      by: me.id,
      target: me.id,
      label: `demande à devenir l'hôte, à la place de ${host.name}`,
    });
    return 'vote';
  }
}
