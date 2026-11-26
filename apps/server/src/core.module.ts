// Kept only for the card table's module (activities/cards/cards.module.ts, changed in parallel by task 6.8), which
// imports it for the MediaService: it is the MediaModule now. Once the card table imports MediaModule, this file goes.
// Every other module imports the domains it uses (cache, storage, media, accounts, messages, rooms' rows).
import { Module } from '@nestjs/common';
import { MediaModule } from './media/media.module.js';

@Module({ imports: [MediaModule], exports: [MediaModule] })
export class CoreModule {}
