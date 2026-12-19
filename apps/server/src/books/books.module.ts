// Ma Petite Histoire's published books (add-book-app): the intents, the upload's HTTP routes and the books host with
// its home book; the rooms being played told when a book's previews go (BookPreviewsLive). Their rows, files and
// reader: BookStoreModule (the console and the retention import it too). main.ts mounts the books host and the
// upload's body reader on Express, before Nest's own handlers.
import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { MessagesModule } from '../messages/messages.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { BookPreviewsLive } from './book-previews-live.js';
import { BookStoreModule } from './book-store.module.js';
import { BookUploadController } from './book-upload.controller.js';
import { BookUploads } from './book-uploads.js';
import { BooksGateway } from './books.gateway.js';
import { BooksHost } from './books-host.js';
import { BooksService } from './books.service.js';
import { HomeBook } from './home-book.js';

@Module({
  imports: [BookStoreModule, StorageModule, CacheModule, MessagesModule, RealtimeModule],
  providers: [BookUploads, BooksService, BooksGateway, BooksHost, HomeBook, BookPreviewsLive],
  controllers: [BookUploadController],
  exports: [BooksHost, BookUploads, BookStoreModule],
})
export class BooksModule {}
