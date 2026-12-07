// The pictures (openspec: media-storage): converted by usage, stored in RustFS, served by /media/:id.
import { type MiddlewareConsumer, Module, type NestModule, RequestMethod } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { UploadBody } from './upload.middleware.js';

@Module({
  imports: [StorageModule, CacheModule],
  providers: [MediaService],
  controllers: [MediaController],
  exports: [MediaService],
})
export class MediaModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(UploadBody).forRoutes({ path: 'api/media', method: RequestMethod.POST });
  }
}
