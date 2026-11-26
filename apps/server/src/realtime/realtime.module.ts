// What every module's gateway uses to run its intents, and this server's package (its version, read once).
import { Module } from '@nestjs/common';
import { CoreModule } from '../core.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { IntentRunner } from './intent-runner.js';
import { SERVER_PACKAGE, serverPackage } from './server-package.js';

@Module({ imports: [CoreModule, RoomsModule], providers: [IntentRunner, serverPackage],
  exports: [IntentRunner, RoomsModule, SERVER_PACKAGE] })
export class RealtimeModule {}
