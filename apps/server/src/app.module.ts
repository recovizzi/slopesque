// The server (openspec: plan-slopesque-v1, refactor-architecture): one module per domain (design decision 12) — the
// configuration and Postgres (global), the accounts, the pictures, the rooms' hub (with the chat and the rooms' core),
// the activities (each a module with its own gateway), Ma Petite Histoire's published books, the extension icon's badge (POST /api/unread); the
// connection's gateway and the accounts' intents, which reach the rooms being played, are the application's; and the
// background jobs (UpkeepModule: RustFS's check and watch, the retention), the server's only.
import { Module } from '@nestjs/common';
import { AccountsModule } from './accounts/accounts.module.js';
import { AccountsGateway } from './accounts/accounts.gateway.js';
import { ActivitiesModule } from './activities/activities.module.js';
import { BooksModule } from './books/books.module.js';
import { ConfigModule } from './config/config.module.js';
import { DbModule } from './db/db.module.js';
import { DecksModule } from './decks/decks.module.js';
import { HealthModule } from './health/health.module.js';
import { MediaModule } from './media/media.module.js';
import { ConnectionGateway } from './realtime/connection.gateway.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { SocketModule } from './realtime/socket-server.js';
import { HubModule } from './rooms/hub/hub.module.js';
import { UnreadModule } from './unread/unread.module.js';
import { UpkeepModule } from './upkeep/upkeep.module.js';

@Module({
  imports: [
    ConfigModule,
    DbModule,
    HealthModule,
    AccountsModule,
    MediaModule,
    DecksModule,
    BooksModule,
    SocketModule,
    RealtimeModule,
    HubModule,
    ActivitiesModule,
    UnreadModule,
    UpkeepModule,
  ],
  providers: [ConnectionGateway, AccountsGateway],
})
export class AppModule {}
