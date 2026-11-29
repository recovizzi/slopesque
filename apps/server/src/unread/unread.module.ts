// The extension icon's badge (openspec add-unread-badge): POST /api/unread, the players' messages not seen while the
// panel is closed.
import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { CacheModule } from '../cache/cache.module.js';
import { UnreadController } from './unread.controller.js';
import { UnreadService } from './unread.service.js';

@Module({ imports: [AccountsModule, CacheModule], providers: [UnreadService], controllers: [UnreadController] })
export class UnreadModule {}
