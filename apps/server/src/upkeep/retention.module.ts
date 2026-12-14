// The retention's pass, without its timer: what the console's `purge:run` and the server's Upkeep run.
import { Module } from '@nestjs/common';
import { BookStoreModule } from '../books/book-store.module.js';
import { MediaModule } from '../media/media.module.js';
import { MessagesModule } from '../messages/messages.module.js';
import { Retention } from './retention.service.js';

@Module({ imports: [MessagesModule, MediaModule, BookStoreModule], providers: [Retention], exports: [Retention] })
export class RetentionModule {}
