// What every module's gateway uses: the IntentRunner, the rooms' core (re-exported: a gateway's module imports this
// one only), and this server's package (its version, read once).
import { Module } from '@nestjs/common';
import { CacheModule } from '../cache/cache.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { IntentRunner } from './intent-runner.js';
import { SERVER_PACKAGE, serverPackage } from './server-package.js';

@Module({
  imports: [CacheModule, RoomsModule],
  providers: [IntentRunner, serverPackage],
  exports: [IntentRunner, RoomsModule, SERVER_PACKAGE],
})
export class RealtimeModule {}
