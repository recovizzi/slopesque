// RustFS, never required (external-services): where the pictures are stored, and how full it is.
import { Module } from '@nestjs/common';
import { StorageService } from './storage.service.js';

@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
