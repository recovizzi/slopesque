// The retention's pass, without its timer: what the console's `purge:run` and the server's Upkeep run.
import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { MessagesModule } from '../messages/messages.module.js';
import { Retention } from './retention.service.js';

@Module({ imports: [MessagesModule, MediaModule], providers: [Retention], exports: [Retention] })
export class RetentionModule {}
