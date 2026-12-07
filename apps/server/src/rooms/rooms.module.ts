// The rooms' core (refactor-architecture, design decisions 1 and 12), which every activity may use; it imports no
// activity: the rooms in memory (RoomRegistry) and their events (RoomEvents), the members (RoomMembers), the room's
// lines (RoomVoice), the rankings (Scores), the votes, the activities (found by Nest's discovery) and the switch
// between them.
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { MessagesModule } from '../messages/messages.module.js';
import { MediaModule } from '../media/media.module.js';
import { SocketModule } from '../realtime/socket-server.js';
import { Activities } from './activities.service.js';
import { AdminNoticeBus } from './admin-notice-bus.js';
import { ActivitySwitch } from './activity-switch.service.js';
import { RoomEvents } from './room-events.js';
import { RoomMembers } from './room-members.service.js';
import { RoomRegistry } from './room-registry.js';
import { RoomVoice } from './room-voice.service.js';
import { Scores } from './scores.service.js';
import { Votes } from './votes.service.js';

const CORE = [
  AdminNoticeBus,
  RoomEvents,
  RoomMembers,
  RoomVoice,
  Scores,
  RoomRegistry,
  Votes,
  Activities,
  ActivitySwitch,
];

@Module({ imports: [MessagesModule, MediaModule, DiscoveryModule, SocketModule], providers: CORE, exports: CORE })
export class RoomsModule {}
