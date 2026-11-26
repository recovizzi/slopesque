// The rooms' rows (openspec: game-session, admin-console): made and deleted by the console, found by their key, and
// the console's notices to the running server (NOTIFY). Shared with the console, which plays no room.
import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';

@Module({ providers: [RoomsService], exports: [RoomsService] })
export class RoomStoreModule {}
