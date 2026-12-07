// The host of a room (openspec: game-session): the first player of a new room; the role given by the host, or taken
// with /hote when the host has been away for 5 min (else refused, to the asker only: no vote).
import { Injectable } from '@nestjs/common';
import { hostGone, hostStays } from '@slopesque/shared';
import type { Account } from '../../accounts/accounts.service.js';
import { UserError } from '../../errors.js';
import { RoomEvents } from '../room-events.js';
import { RoomMembers } from '../room-members.service.js';
import type { RoomRt } from '../room-rt.js';
import { RoomsService } from '../rooms.service.js';
import { RoomVoice } from '../room-voice.service.js';

@Injectable()
export class RoomHost {
  constructor(
    private readonly rooms: RoomsService,
    private readonly events: RoomEvents,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
  ) {}

  async set(rt: RoomRt, to: string) {
    await this.rooms.setHost(rt.room.id, to);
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

  /** /hote: the host already; the host away for 5 min or more (or gone from the room): the role at once, said in the
   *  chat; else refused, to me only (hostStays: the panel says it first). */
  async ask(rt: RoomRt, me: Account): Promise<'already' | 'taken'> {
    if (rt.room.hostId === me.id) return 'already';
    const [host] = rt.room.hostId ? await this.members.list(rt, rt.room.hostId) : [];
    const now = Date.now();
    if (!hostGone(host, now)) throw new UserError(hostStays(host!, now));
    await this.set(rt, me.id);
    await this.voice.say(rt, `${me.name} a pris la place d'hôte du salon.`, true);
    return 'taken';
  }
}
