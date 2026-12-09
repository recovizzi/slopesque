// The player's account over the WebSocket (openspec: player-account): his profile, his rooms, another device's code
// (« Reprendre un compte »), a new code (the other devices, on the old one, are disconnected); a room taken off my list
// is a room I left (openspec add-decks-app: its table leaves my creations).
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../realtime/socket-types.js';
import { RoomDecks } from '../decks/room-decks.service.js';
import { IntentRunner } from '../realtime/intent-runner.js';
import { SocketServer } from '../realtime/socket-server.js';
import { RoomMembers } from '../rooms/room-members.service.js';
import { Presence } from '../rooms/hub/presence.service.js';
import { AccountsService } from './accounts.service.js';

@WebSocketGateway()
export class AccountsGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly accounts: AccountsService,
    private readonly presence: Presence,
    private readonly members: RoomMembers,
    private readonly sockets: SocketServer,
    private readonly roomDecks: RoomDecks,
  ) {}

  @SubscribeMessage('profile:set')
  profile(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('profile:set', b, async v => {
      const a = await this.accounts.updateProfile(this.intents.me(s).id, v);
      if (v.hue != null) await this.members.setHue(a.id, v.hue); // my colour in every room
      s.data.account = a;
      await this.presence.profileChanged(a.id);
      return this.accounts.view(a);
    });
  }

  @SubscribeMessage('account:set-rooms')
  saveRooms(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('account:set-rooms', b, async v => {
      const me = this.intents.me(s).id,
        before = (await this.accounts.get(me))?.rooms ?? [];
      await this.accounts.saveRooms(me, v.rooms);
      // a room taken off my list: I have left it (its table no longer shows my creations: openspec add-decks-app)
      const kept = new Set(v.rooms.map(r => r.key));
      await this.roomDecks.left(
        me,
        before.filter(r => !kept.has(r.key)).map(r => r.key),
      );
      return null;
    });
  }

  @SubscribeMessage('account:check')
  find(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('account:check', b, v => this.accounts.find(v.code, s.data.ip, v.resume));
  }

  @SubscribeMessage('account:renew')
  renew(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('account:renew', b, async v => {
      await this.accounts.renew(this.intents.me(s).id, v.code);
      this.sockets.kickAccount(this.intents.me(s).id, s.id); // the other devices used the old code
      return null;
    });
  }
}
