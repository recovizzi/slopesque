// The rooms' hub (design decision 12): the way into a room (RoomHub: it only routes), the presence, the host, the
// social credit, the full state, the console's notices, and the rooms' gateway. It depends on the core (RoomsModule,
// through RealtimeModule) and on the chat, never on an activity's module: those are the application's
// (ActivitiesModule).
import { Module } from '@nestjs/common';
import { ChatModule } from '../../chat/chat.module.js';
import { MessagesModule } from '../../messages/messages.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { SocketModule } from '../../realtime/socket-server.js';
import { AdminNotices } from './admin-notices.service.js';
import { Presence } from './presence.service.js';
import { RoomHost } from './room-host.service.js';
import { RoomHub } from './room-hub.service.js';
import { RoomLoader } from './room-loader.service.js';
import { RoomStates } from './room-state.service.js';
import { RoomStoreModule } from '../room-store.module.js';
import { RoomsGateway } from './rooms.gateway.js';
import { SocialCredit } from './social-credit.service.js';

@Module({
  imports: [RoomStoreModule, MessagesModule, SocketModule, RealtimeModule, ChatModule],
  providers: [RoomLoader, Presence, RoomHost, SocialCredit, RoomStates, AdminNotices, RoomHub, RoomsGateway],
  exports: [RoomHub, Presence],
})
export class HubModule {}
