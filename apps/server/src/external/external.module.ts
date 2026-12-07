// What the server reads from outside for the chat (openspec: chat-activity, external-services): GIF providers, link
// previews, and the YouTube player's page the chat embeds.
import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { MediaModule } from '../media/media.module.js';
import { GifService } from './gif.service.js';
import { PreviewService } from './preview.service.js';
import { YoutubePageController } from './youtube-page.controller.js';

@Module({
  imports: [CacheModule, MediaModule],
  controllers: [YoutubePageController], // the chat's YouTube player page (openspec: fix-chat-youtube)
  providers: [GifService, PreviewService],
  exports: [GifService, PreviewService],
})
export class ExternalModule {}
