import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../../realtime/socket-types.js';
import { IntentRunner } from '../../../realtime/intent-runner.js';
import { CoincheGame } from './coinche.service.js';

@WebSocketGateway()
export class CoincheGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly coinche: CoincheGame,
  ) {}

  @SubscribeMessage('coinche:say')
  say(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'coinche:say', b, async (v, rt, me) => {
      await this.coinche.act(rt, me.id, { say: v });
      return null;
    });
  }

  @SubscribeMessage('coinche:next')
  next(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'coinche:next', b, (_v, rt, me) => this.coinche.ready(rt, me.id));
  }

  @SubscribeMessage('coinche:target')
  target(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'coinche:target', b, (v, rt, me) => this.coinche.setTarget(rt, me.id, v.target));
  }
}
