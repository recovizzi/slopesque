// The pictures (openspec: media-storage): converted by usage, stored in RustFS, served by /media/:id.
import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';

@Module({
  imports: [StorageModule, CacheModule],
  providers: [MediaService],
  controllers: [MediaController],
  exports: [MediaService],
})
export class MediaModule {}
