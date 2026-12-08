// The server's background jobs (Upkeep): imported by the AppModule only, never by the console's module.
import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module.js';
import { RetentionModule } from './retention.module.js';
import { Upkeep } from './upkeep.service.js';

@Module({ imports: [StorageModule, RetentionModule], providers: [Upkeep] })
export class UpkeepModule {}
