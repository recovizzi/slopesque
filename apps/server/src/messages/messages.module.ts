// The chat's messages in Postgres (openspec: chat-activity, data-retention): written, read by pages, purged after 30
// days, their link previews taken off when their page is gone (PreviewDrops). Below the rooms' core (whose lines and
// votes are messages) and shared with the admin console; the chat as it is played (its intents, the room's library)
// is the ChatModule.
import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { RoomStoreModule } from '../rooms/room-store.module.js';
import { MessageStore } from './message-store.service.js';
import { PreviewDrops } from './preview-drops.js';

@Module({
  imports: [MediaModule, RoomStoreModule],
  providers: [MessageStore, PreviewDrops],
  exports: [MessageStore, PreviewDrops],
})
export class MessagesModule {}
