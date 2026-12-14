// What the published books need without the WebSocket nor HTTP (the console imports it, as the retention does): the
// configuration, the server's reader, the books' rows and files, their sweep and their state.
import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module.js';
import { BookFiles } from './book-files.js';
import { BookReader } from './book-reader.js';
import { BookStore } from './book-store.js';
import { BookSweep } from './book-sweep.js';
import { BooksConfig } from './books-config.js';
import { BooksStatus } from './books-status.js';

const PROVIDERS = [BooksConfig, BookReader, BookFiles, BookStore, BookSweep, BooksStatus];

@Module({ imports: [StorageModule], providers: PROVIDERS, exports: PROVIDERS })
export class BookStoreModule {}
