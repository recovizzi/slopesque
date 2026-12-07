// What the admin console did to the rooms, heard by the running server (openspec: admin-console): a room deleted (its
// players sent away), a code reset (its connections end), a message removed, the members changed (each player gets the
// room's full state again). The notices of a module outside the core are that module's own (AdminNoticeBus).
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { SocketServer } from '../../realtime/socket-server.js';
import { AdminNoticeBus } from '../admin-notice-bus.js';
import { RoomEvents } from '../room-events.js';
import { RoomRegistry } from '../room-registry.js';
import type { RoomRt } from '../room-rt.js';
import { RoomsService } from '../rooms.service.js';
import { safely } from '../safely.js';
import { Presence } from './presence.service.js';
import { RoomStates } from './room-state.service.js';

@Injectable()
export class AdminNotices implements OnModuleInit {
  private readonly log = new Logger('Salons');

  constructor(
    private readonly bus: AdminNoticeBus,
    private readonly rooms: RoomRegistry,
    private readonly roomRows: RoomsService,
    private readonly events: RoomEvents,
    private readonly presence: Presence,
    private readonly states: RoomStates,
    private readonly sockets: SocketServer,
  ) {}

  onModuleInit() {
    this.bus.on('room-deleted', ({ key }) => {
      for (const rt of this.rooms.all())
        if (rt.room.key === key) {
          this.events.send(rt, 'room-gone', { key });
          this.events.empty(rt);
          this.presence.drop(rt);
          this.rooms.remove(rt.room.id);
          this.log.log(`salon ${key} supprimé par un admin`);
        }
    });
    this.bus.on('code-reset', ({ accountId }) => this.sockets.kickAccount(accountId, null));
    this.bus.on('message-removed', ({ roomId, id }) => {
      const rt = this.rooms.get(roomId);
      if (rt) this.events.emit(rt, { type: 'message-removed', id });
    });
    this.bus.on('members-changed', ({ roomId }) => {
      const rt = this.rooms.get(roomId);
      if (rt) void safely(this.log, this.rooms, rt, 'the resync after a console change', () => this.resync(rt));
    });
  }

  /** Something changed behind the room's back (the console): each player gets the room's full state again. */
  private async resync(rt: RoomRt) {
    const fresh = await this.roomRows.byId(rt.room.id);
    if (fresh) rt.room = fresh;
    rt.seq++;
    await this.events.sendEach(rt, 'state', me => this.states.of(rt, me));
  }
}
