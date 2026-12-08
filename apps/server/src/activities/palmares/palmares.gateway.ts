import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { Palmares } from './palmares.service.js';

@WebSocketGateway()
export class PalmaresGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly palmares: Palmares,
  ) {}

  @SubscribeMessage('palmares:list')
  list(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'palmares:list', b, (_v, rt) => this.palmares.list(rt));
  }
}
