// The Paquets de cartes app's intents (openspec: add-decks-app): my creations (trumps, backs, robots' names), outside any room (they are my
// account's); deck:list-room, in a room: what its host may choose. (cards:set-look, the host's choice: the cards' gateway.)
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../realtime/socket-types.js';
import { IntentRunner } from '../realtime/intent-runner.js';
import { DecksService } from './decks.service.js';
import { RoomDecks } from './room-decks.service.js';

@WebSocketGateway()
export class DecksGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly decks: DecksService,
    private readonly room: RoomDecks,
  ) {}

  private me(s: AppSocket) {
    return this.intents.me(s).id;
  }

  @SubscribeMessage('deck:list')
  list(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:list', b, () => this.decks.list(this.me(s)));
  }

  @SubscribeMessage('deck:create')
  create(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:create', b, v => this.decks.create(this.me(s), v.kind, v.name, v.back, v.names));
  }

  @SubscribeMessage('deck:rename')
  rename(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:rename', b, v => this.decks.rename(this.me(s), v.id, v.name));
  }

  @SubscribeMessage('deck:set-card')
  card(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:set-card', b, v => this.decks.setCard(this.me(s), v.id, v.card, v.mediaId));
  }

  @SubscribeMessage('deck:swap')
  swap(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:swap', b, v => this.decks.swap(this.me(s), v.id, v.first, v.second));
  }

  @SubscribeMessage('deck:set-back')
  back(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:set-back', b, v => this.decks.back(this.me(s), v.id, v.bordered, v.mirrored));
  }

  @SubscribeMessage('deck:set-names')
  names(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:set-names', b, v => this.decks.names(this.me(s), v.id, v.names));
  }

  @SubscribeMessage('deck:duplicate')
  duplicate(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:duplicate', b, v => this.decks.duplicate(this.me(s), v.id));
  }

  @SubscribeMessage('deck:remove')
  remove(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:remove', b, async v => {
      await this.decks.remove(this.me(s), v.id);
    });
  }

  @SubscribeMessage('deck:get-ticket')
  ticket(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('deck:get-ticket', b, v => this.decks.ticket(this.me(s), v.shape, v.crop));
  }

  @SubscribeMessage('deck:list-room')
  forRoom(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'deck:list-room', b, (_v, rt) => this.room.forRoom(rt.room));
  }
}
