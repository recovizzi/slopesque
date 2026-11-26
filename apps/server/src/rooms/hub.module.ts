// The hub of the rooms: joining, the full state, choosing the activity, the host, the credit. It depends on the core
// (RoomsModule, whose Activities lists the activities by Nest's discovery) and on the chat, never on an activity's
// module: those are the application's (ActivitiesModule).
import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module.js';
import { CoreModule } from '../core.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { RoomHub } from './room-hub.service.js';
import { RoomsGateway } from './rooms.gateway.js';

@Module({ imports: [CoreModule, RealtimeModule, ChatModule], providers: [RoomHub, RoomsGateway], exports: [RoomHub] })
export class HubModule {}
