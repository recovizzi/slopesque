// The Paquets de cartes app (openspec: add-decks-app): the players' creations and what a room may show of them. The
// card table (activities/cards: look.service.ts) shows the host's choice.
import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { DecksGateway } from './decks.gateway.js';
import { DecksService } from './decks.service.js';
import { RoomDecks } from './room-decks.service.js';

@Module({
  imports: [MediaModule, RealtimeModule],
  providers: [DecksService, RoomDecks, DecksGateway],
  exports: [DecksService, RoomDecks],
})
export class DecksModule {}
