// The accounts (openspec: player-account): found by the HMAC of their code; POST /api/account/check. Their intents
// over the WebSocket are the application's (AccountsGateway: they reach the rooms being played).
import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { AdminLogModule } from '../db/admin-log.module.js';
import { AccountsController } from './accounts.controller.js';
import { AccountsService } from './accounts.service.js';

@Module({
  imports: [CacheModule, AdminLogModule],
  providers: [AccountsService],
  controllers: [AccountsController],
  exports: [AccountsService],
})
export class AccountsModule {}
