import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { WheelActivity } from './wheel.service.js';

@WebSocketGateway()
export class WheelGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly wheel: WheelActivity,
  ) {}

  @SubscribeMessage('wheel:set-items')
  set(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'wheel:set-items', b, (v, rt, me) => this.wheel.set(rt, me.id, v.items));
  }

  @SubscribeMessage('wheel:spin')
  spin(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'wheel:spin', b, (_v, rt, me) => this.wheel.spin(rt, me.id));
  }

  @SubscribeMessage('wheel:continue')
  edit(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'wheel:continue', b, (_v, rt, me) => this.wheel.edit(rt, me.id));
  }
}
