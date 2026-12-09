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

  @SubscribeMessage('coinche:bid')
  say(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'coinche:bid', b, async (v, rt, me) => {
      await this.coinche.act(rt, me.id, { say: v });
      return null;
    });
  }

  @SubscribeMessage('coinche:continue')
  next(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'coinche:continue', b, (_v, rt, me) => this.coinche.ready(rt, me.id));
  }

  @SubscribeMessage('coinche:set-target')
  target(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'coinche:set-target', b, (v, rt, me) => this.coinche.setTarget(rt, me.id, v.target));
  }
}
