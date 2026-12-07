import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { Effects } from './effects.service.js';

const SLOW_EFFECTS = "Doucement : trop d'effets.";

@WebSocketGateway()
export class EffectsGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly rooms: RoomRegistry,
    private readonly effects: Effects,
  ) {}

  @SubscribeMessage('effect:play')
  play(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('effect:play', b, async v => {
      await this.intents.limit(s, 'effects', SLOW_EFFECTS);
      await this.effects.play(this.rooms.roomOf(s), this.intents.me(s).id, v);
      return null;
    });
  }
}
