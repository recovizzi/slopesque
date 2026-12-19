// What the published books need without the WebSocket nor HTTP (the console imports it, as the retention does): the
// configuration, the server's reader, the books' rows and files, their sweep, their state, and what Slopesque shows of
// them following them (BookFollow: their previews in Redis and the chat, their cards in the chat, the console's
// notices).
import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { MessagesModule } from '../messages/messages.module.js';
import { RoomStoreModule } from '../rooms/room-store.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { BookFiles } from './book-files.js';
import { BookCards } from './book-cards.js';
import { BookFollow } from './book-follow.js';
import { BookPreviews } from './book-previews.js';
import { BookReader } from './book-reader.js';
import { BookStore } from './book-store.js';
import { BookSweep } from './book-sweep.js';
import { BooksConfig } from './books-config.js';
import { BooksStatus } from './books-status.js';

const PROVIDERS = [
  BooksConfig,
  BookReader,
  BookFiles,
  BookStore,
  BookSweep,
  BooksStatus,
  BookPreviews,
  BookCards,
  BookFollow,
];

@Module({
  imports: [StorageModule, CacheModule, MessagesModule, RoomStoreModule],
  providers: PROVIDERS,
  exports: PROVIDERS,
})
export class BookStoreModule {}
