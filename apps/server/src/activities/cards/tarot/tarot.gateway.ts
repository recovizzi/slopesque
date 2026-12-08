// The Tarot's intents: its bidding, call, écart, poignées and chelem; the host's option (tricks shown).
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../../realtime/socket-types.js';
import { IntentRunner } from '../../../realtime/intent-runner.js';
import { TarotOptions } from './options.service.js';
import { TarotGame } from './tarot.service.js';

@WebSocketGateway()
export class TarotGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly tarot: TarotGame,
    private readonly options: TarotOptions,
  ) {}

  @SubscribeMessage('tarot:bid')
  bid(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'tarot:bid', b, (v, rt, me) => this.tarot.act(rt, me.id, { bid: v.bid }));
  }

  @SubscribeMessage('tarot:call')
  call(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'tarot:call', b, (v, rt, me) => this.tarot.act(rt, me.id, { call: v.card }));
  }

  @SubscribeMessage('tarot:discard')
  discard(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'tarot:discard', b, (v, rt, me) => this.tarot.act(rt, me.id, { discard: v.cards }));
  }

  @SubscribeMessage('tarot:announce-handful')
  handful(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'tarot:announce-handful', b, (v, rt, me) => this.tarot.handful(rt, me.id, v.level));
  }

  @SubscribeMessage('tarot:announce-chelem')
  chelem(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'tarot:announce-chelem', b, (_v, rt, me) => this.tarot.chelem(rt, me.id));
  }

  // ---------------------------------------------------------------- the host's options of the Tarot
  @SubscribeMessage('tarot:set-tricks-visible')
  tricks(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'tarot:set-tricks-visible', b, (v, rt, me) =>
      this.options.tricks(rt, me.id, v.visible),
    );
  }
}
