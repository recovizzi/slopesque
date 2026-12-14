// GET / (the server's own page) and GET /api/health (the state of each service).
import { Module } from '@nestjs/common';
import { BookStoreModule } from '../books/book-store.module.js';
import { CacheModule } from '../cache/cache.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { HealthController } from './health.controller.js';
import { HomeController } from './home.controller.js';

@Module({ imports: [CacheModule, StorageModule, BookStoreModule], controllers: [HomeController, HealthController] })
export class HealthModule {}
