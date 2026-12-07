// What the admin console uses (no WebSocket, no room being played): the configuration, Postgres, and the domains it
// reads and changes — accounts, rooms' rows, messages, pictures, storage, cache. Each domain is its own module, the
// same the server imports (refactor-architecture, design decision 12).
import { Module } from '@nestjs/common';
import { AccountsModule } from './accounts/accounts.module.js';
import { CacheModule } from './cache/cache.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { ConfigModule } from './config/config.module.js';
import { DbModule } from './db/db.module.js';
import { MediaModule } from './media/media.module.js';
import { RoomStoreModule } from './rooms/room-store.module.js';
import { StorageModule } from './storage/storage.module.js';

@Module({
  imports: [
    ConfigModule,
    DbModule,
    CacheModule,
    StorageModule,
    MediaModule,
    AccountsModule,
    MessagesModule,
    RoomStoreModule,
  ],
})
export class ConsoleModule {}
