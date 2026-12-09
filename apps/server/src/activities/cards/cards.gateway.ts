// The card table's intents, whatever the game: deal, play or pass, take a seat or leave it, /kick, the host's settings
// (the cards' look among them).
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { CardsActivity } from './cards.activity.js';
import { TableLook } from './look.service.js';
import { CardsSettings } from './settings.service.js';

@WebSocketGateway()
export class CardsGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly cards: CardsActivity,
    private readonly settings: CardsSettings,
    private readonly look: TableLook,
  ) {}

  @SubscribeMessage('cards:set-look')
  chooseLook(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:set-look', b, (v, rt, me) => this.look.choose(rt, me.id, v.kind, v.deck));
  }

  @SubscribeMessage('cards:deal')
  deal(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:deal', b, (_v, rt, me) => this.cards.deal(rt, me.id));
  }

  @SubscribeMessage('cards:play')
  play(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:play', b, (v, rt, me) => this.cards.move(rt, me.id, { play: v.cards }));
  }

  @SubscribeMessage('cards:pass')
  pass(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:pass', b, (_v, rt, me) => this.cards.move(rt, me.id, { pass: true }));
  }

  @SubscribeMessage('table:join')
  join(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'table:join', b, (_v, rt, me) => this.cards.join(rt, me));
  }

  @SubscribeMessage('table:leave')
  leave(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'table:leave', b, (_v, rt, me) => this.cards.leave(rt, me.id));
  }

  @SubscribeMessage('kick:ask')
  kick(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'kick:ask', b, (v, rt, me) => this.cards.askKick(rt, me.id, v.name));
  }

  // ---------------------------------------------------------------- the host's settings
  @SubscribeMessage('cards:set-bots')
  bots(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:set-bots', b, (v, rt, me) => this.settings.bots(rt, me.id, v.level));
  }

  @SubscribeMessage('cards:set-player-count')
  players(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:set-player-count', b, (v, rt, me) =>
      this.settings.players(rt, me.id, v.game, v.playerCount),
    );
  }

  @SubscribeMessage('cards:set-deal-mode')
  dealMode(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'cards:set-deal-mode', b, (v, rt, me) => this.settings.dealMode(rt, me.id, v.mode));
  }
}
