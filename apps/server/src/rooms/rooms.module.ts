// The rooms' core (refactor-architecture, design decisions 1 and 12): the rooms in memory, the votes, the activities
// (found by Nest's discovery) and the switch between them, which every activity may use; it imports no activity.
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { MessagesModule } from '../chat/messages.module.js';
import { MediaModule } from '../media/media.module.js';
import { SocketModule } from '../realtime/socket-server.js';
import { Activities } from './activities.service.js';
import { ActivitySwitch } from './activity-switch.service.js';
import { RoomRegistry } from './room-registry.js';
import { Votes } from './votes.service.js';

@Module({
  imports: [MessagesModule, MediaModule, DiscoveryModule, SocketModule],
  providers: [RoomRegistry, Votes, Activities, ActivitySwitch],
  exports: [RoomRegistry, Votes, Activities, ActivitySwitch],
})
export class RoomsModule {}
