// What the admin console uses (no WebSocket, no room being played): the configuration, Postgres, and the domains it
// reads and changes — accounts, rooms' rows, messages, pictures, published books, storage, cache, the retention's pass. Each domain is
// its own module, the same the server imports (refactor-architecture, design decision 12); none starts a background
// job (the server's are in UpkeepModule, which this module never imports).
import { Module } from '@nestjs/common';
import { AccountsModule } from './accounts/accounts.module.js';
import { BookStoreModule } from './books/book-store.module.js';
import { CacheModule } from './cache/cache.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { ConfigModule } from './config/config.module.js';
import { DbModule } from './db/db.module.js';
import { MediaModule } from './media/media.module.js';
import { RoomStoreModule } from './rooms/room-store.module.js';
import { RetentionModule } from './upkeep/retention.module.js';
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
    RetentionModule,
    BookStoreModule,
  ],
})
export class ConsoleModule {}
