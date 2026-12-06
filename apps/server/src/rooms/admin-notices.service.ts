// What the admin console did, heard by the running server (openspec: admin-console; Postgres LISTEN/NOTIFY): a room
// deleted (its players sent away), a code reset (its connections end), a message removed, a proposition removed
// (add-proposals-app: outside the numbered events, as its author's removal), the members or the room changed (each
// player gets the room's full state again).
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type postgres from 'postgres';
import type { ProposalEvent } from '@slopesque/shared';
import { SQL } from '../db/db.module.js';
import { SocketServer } from '../realtime/socket-server.js';
import { Presence } from './presence.service.js';
import { RoomEvents } from './room-events.js';
import { RoomRegistry } from './room-registry.js';
import type { RoomRt, SocketData } from './room-rt.js';
import { safely } from './safely.js';
import { RoomStates } from './room-state.service.js';
import { ADMIN_CHANNEL, RoomsService, type AdminNotice } from './rooms.service.js';

@Injectable()
export class AdminNotices implements OnModuleInit {
  private readonly log = new Logger('Salons');

  constructor(
    @Inject(SQL) private readonly sql: postgres.Sql,
    private readonly rooms: RoomRegistry,
    private readonly roomRows: RoomsService,
    private readonly events: RoomEvents,
    private readonly presence: Presence,
    private readonly states: RoomStates,
    private readonly sockets: SocketServer,
  ) {}

  async onModuleInit() {
    await this.sql.listen(ADMIN_CHANNEL, payload => {
      try {
        this.onAdmin(JSON.parse(payload) as AdminNotice);
      } catch {
        /* malformed */
      }
    });
  }

  private onAdmin(n: AdminNotice) {
    if (n.type === 'room-deleted') {
      for (const rt of this.rooms.all())
        if (rt.room.key === n.key) {
          const id = rt.room.id;
          this.sockets.io.to(`room:${id}`).emit('room-gone', { key: n.key });
          this.sockets.io.in(`room:${id}`).socketsLeave(`room:${id}`);
          this.presence.drop(rt);
          this.rooms.remove(id);
          this.log.log(`salon ${n.key} supprimé par un admin`);
        }
    } else if (n.type === 'code-reset') this.sockets.kickAccount(n.accountId, null);
    else if (n.type === 'message-removed') {
      const rt = this.rooms.get(n.roomId);
      if (rt) this.events.emit(rt, { type: 'message-removed', id: n.id });
    } else if (n.type === 'proposal-removed') {
      const rt = this.rooms.get(n.roomId);
      if (rt) this.events.to(rt).emit('proposal', { type: 'removed', id: n.id } satisfies ProposalEvent);
    } else if (n.type === 'members-changed' || n.type === 'room-changed') {
      for (const rt of this.rooms.all()) {
        if ('roomId' in n ? rt.room.id === n.roomId : rt.room.key === n.key)
          void safely(this.log, this.rooms, rt, 'the resync after a console change', () => this.resync(rt));
      }
    }
  }

  /** Something changed behind the room's back (the console): each player gets the room's full state again. */
  private async resync(rt: RoomRt) {
    const fresh = await this.roomRows.byId(rt.room.id);
    if (fresh) rt.room = fresh;
    rt.seq++;
    for (const s of await this.sockets.io.in(`room:${rt.room.id}`).fetchSockets()) {
      s.emit('state', await this.states.of(rt, (s.data as SocketData).account.id));
    }
  }
}
