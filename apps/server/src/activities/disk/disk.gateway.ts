import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { DiskActivity } from './disk.service.js';

@WebSocketGateway()
export class DiskGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly disk: DiskActivity,
  ) {}

  @SubscribeMessage('disk:set-rules')
  rules(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'disk:set-rules', b, (v, rt, me) => this.disk.rules(rt, me.id, v));
  }

  @SubscribeMessage('disk:join')
  join(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'disk:join', b, (_v, rt, me) => this.disk.join(rt, me));
  }

  @SubscribeMessage('disk:start')
  start(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'disk:start', b, (v, rt, me) => this.disk.start(rt, me.id, v.word, v.target));
  }

  @SubscribeMessage('disk:guess')
  guess(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'disk:guess', b, (v, rt, me) => this.disk.guess(rt, me.id, v.value));
  }

  @SubscribeMessage('disk:continue')
  next(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'disk:continue', b, (_v, rt, me) => this.disk.next(rt, me.id));
  }
}
