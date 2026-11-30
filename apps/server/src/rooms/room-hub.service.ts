// The way into a room (openspec: realtime-sync, game-session; design decision 12): it only routes — the room found by
// its key, left for another one, loaded (RoomLoader), joined (Presence), its full state (RoomStates). The other
// intents of the rooms go from their gateway straight to their service: the host (RoomHost), the activity
// (ActivitySwitch), the social credit (SocialCredit), the rankings (Scores), the votes (Votes); the console's notices
// are AdminNotices'.
import { Injectable } from '@nestjs/common';
import type { RoomState } from '@slopesque/shared';
import { UserError } from '../errors.js';
import { Presence, type Connection } from './presence.service.js';
import { RoomLoader } from './room-loader.service.js';
import type { SocketData } from './room-rt.js';
import { RoomStates } from './room-state.service.js';
import { RoomsService } from './rooms.service.js';

@Injectable()
export class RoomHub {
  constructor(
    private readonly store: RoomsService,
    private readonly loader: RoomLoader,
    private readonly presence: Presence,
    private readonly states: RoomStates,
  ) {}

  async join(socket: Connection, key: string, after: number | null): Promise<RoomState> {
    const room = await this.store.byKey(key);
    if (!room) throw new UserError('unknown');
    const data = socket.data as SocketData;
    if (data.roomId && data.roomId !== room.id) this.presence.leave(socket);
    const rt = await this.loader.open(room);
    await this.presence.enter(socket, rt);
    return this.states.of(rt, data.account.id, after);
  }

  /** The socket leaves its room (Presence: away after the grace). */
  leave(socket: Connection) {
    this.presence.leave(socket);
  }
}
