// The chat as it is played (openspec: chat-activity): messages, pictures, GIF, stickers, emoji, photos, link
// previews. Its messages in Postgres are the MessagesModule's.
import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { CacheModule } from '../cache/cache.module.js';
import { ExternalModule } from '../external/external.module.js';
import { MediaModule } from '../media/media.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { ChatRewrites } from './chat-rewrites.service.js';
import { ChatRoom } from './chat-room.service.js';
import { ChatGateway } from './chat.gateway.js';
import { RoomLibrary } from './library.service.js';
import { MessagesModule } from '../messages/messages.module.js';

@Module({
  imports: [MessagesModule, MediaModule, AccountsModule, CacheModule, RealtimeModule, ExternalModule],
  providers: [ChatRoom, ChatRewrites, RoomLibrary, ChatGateway],
  exports: [ChatRoom, RoomLibrary],
})
export class ChatModule {}
