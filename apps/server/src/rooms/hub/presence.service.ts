// Who is in a room (openspec: realtime-sync, game-session): a player joins with each of his connections; he is away
// only after a grace once his last one left (PRESENCE_GRACE_MS, by default PRESENCE.graceMs: 15 s; a page change
// doesn't make him blink away). His first join makes his row in the room (said in the chat), and the host of a new room.
import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ENV, type Env } from '../../config/config.module.js';
import type { AppSocket } from '../../realtime/socket-types.js';
import { Activities } from '../activities.service.js';
import { RoomHost } from './room-host.service.js';
import { RoomMembers } from '../room-members.service.js';
import { RoomRegistry } from '../room-registry.js';
import { roomChannel } from '../room-events.js';
import { isHere, type RoomRt } from '../room-rt.js';
import { RoomVoice } from '../room-voice.service.js';
import { safely } from '../safely.js';

/** What presence reads of a socket: its id, its data (the player, his room), its room channels. */
export type Connection = Pick<AppSocket, 'id' | 'data' | 'join' | 'leave'>;

@Injectable()
export class Presence implements OnModuleDestroy {
  private readonly log = new Logger('Présence');

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly rooms: RoomRegistry,
    private readonly members: RoomMembers,
    private readonly host: RoomHost,
    private readonly voice: RoomVoice,
    private readonly activities: Activities,
  ) {}

  /** The socket's player is in the room (loaded): his row on his first join, the host of a new room. */
  async enter(socket: Connection, rt: RoomRt) {
    const data = socket.data,
      me = data.account.id;
    const existing = await this.members.enroll(rt.room.id, data.account);
    if (!rt.room.hostId) await this.host.set(rt, me); // a new room: its first player hosts it

    const m = rt.members.get(me) ?? { sockets: new Set(), awaySince: null, grace: null };
    rt.members.set(me, m);
    const wasHere = isHere(m);
    if (m.grace) {
      clearTimeout(m.grace);
      m.grace = null;
    }
    m.sockets.add(socket.id);
    m.awaySince = null;
    data.roomId = rt.room.id;
    await socket.join(roomChannel(rt.room.id));
    if (!existing) await this.voice.say(rt, `${data.account.name} rejoint le salon.`, true);
    if (!wasHere || !existing) await this.members.emit(rt, me);
  }

  /** The socket leaves its room; the player is away after the grace if it was his last connection there. */
  leave(socket: Connection) {
    const data = socket.data;
    const rt = data.roomId ? this.rooms.get(data.roomId) : null;
    data.roomId = null;
    if (!rt) return;
    void socket.leave(roomChannel(rt.room.id));
    const me = data.account.id,
      m = rt.members.get(me);
    if (!m) return;
    m.sockets.delete(socket.id);
    if (m.sockets.size || m.grace) return;
    const since = Date.now();
    m.grace = setTimeout(() => {
      m.grace = null;
      if (m.sockets.size) return;
      m.awaySince = since;
      const run = (what: string, step: () => unknown) => void safely(this.log, this.rooms, rt, `${what} (${me})`, step);
      run('noting when he was last seen', () => this.members.seen(rt.room.id, me, new Date(since)));
      run('telling he is away', () => this.members.emit(rt, me));
      for (const a of this.activities.all()) run('an activity noticing he left', () => a.left?.(rt, me));
    }, this.env.PRESENCE_GRACE_MS);
    m.grace.unref?.();
  }

  /** The room is no longer played (deleted by the console): no grace ends in it any more. */
  drop(rt: RoomRt) {
    for (const m of rt.members.values()) if (m.grace) clearTimeout(m.grace);
  }

  /** The server stops: no grace is left running in any room. */
  onModuleDestroy() {
    for (const rt of this.rooms.all()) this.drop(rt);
  }

  /** A profile changed: every room where the player is shown hears it. */
  async profileChanged(accountId: string) {
    for (const rt of this.rooms.all()) if (rt.members.has(accountId)) await this.members.emit(rt, accountId);
  }
}
