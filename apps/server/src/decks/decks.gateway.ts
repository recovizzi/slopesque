// The Paquets de cartes app's intents (openspec: add-decks-app): my creations (trumps, backs, robots' names), outside any room (they are my
// account's); decks:room, in a room: what its host may choose. (cards:look, the host's choice: the cards' gateway.)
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

  @SubscribeMessage('decks:list')
  list(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:list', b, () => this.decks.list(this.me(s)));
  }

  @SubscribeMessage('decks:create')
  create(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:create', b, v => this.decks.create(this.me(s), v.kind, v.name, v.back, v.names));
  }

  @SubscribeMessage('decks:rename')
  rename(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:rename', b, v => this.decks.rename(this.me(s), v.id, v.name));
  }

  @SubscribeMessage('decks:card')
  card(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:card', b, v => this.decks.setCard(this.me(s), v.id, v.card, v.mediaId));
  }

  @SubscribeMessage('decks:swap')
  swap(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:swap', b, v => this.decks.swap(this.me(s), v.id, v.a, v.b));
  }

  @SubscribeMessage('decks:back')
  back(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:back', b, v => this.decks.back(this.me(s), v.id, v.edge, v.mirror));
  }

  @SubscribeMessage('decks:names')
  names(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:names', b, v => this.decks.names(this.me(s), v.id, v.names));
  }

  @SubscribeMessage('decks:duplicate')
  duplicate(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:duplicate', b, v => this.decks.duplicate(this.me(s), v.id));
  }

  @SubscribeMessage('decks:delete')
  remove(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:delete', b, async v => {
      await this.decks.remove(this.me(s), v.id);
    });
  }

  @SubscribeMessage('decks:ticket')
  ticket(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('decks:ticket', b, v => this.decks.ticket(this.me(s), v.shape, v.crop));
  }

  @SubscribeMessage('decks:room')
  forRoom(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'decks:room', b, (_v, rt) => this.room.forRoom(rt.room));
  }
}
