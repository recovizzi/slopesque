// Ma Petite Histoire's publication intents (book-publish): outside any room — a book is its author's account's —, but
// its card sent to the chat of the room I am in, as a message of mine (its rate the chat's).
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { IntentRunner, SLOW_DOWN } from '../realtime/intent-runner.js';
import type { AppSocket } from '../realtime/socket-types.js';
import { BooksService } from './books.service.js';

@WebSocketGateway()
export class BooksGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly books: BooksService,
  ) {}

  private me(s: AppSocket) {
    return this.intents.me(s).id;
  }

  @SubscribeMessage('book:check-name')
  checkName(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('book:check-name', b, v => this.books.checkName(this.me(s), v.name, v.bookId));
  }

  @SubscribeMessage('book:get-ticket')
  ticket(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('book:get-ticket', b, v => this.books.ticket(this.me(s), v));
  }

  @SubscribeMessage('book:list')
  list(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('book:list', b, () => this.books.list(this.me(s)));
  }

  @SubscribeMessage('book:extend')
  extend(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('book:extend', b, v => this.books.extend(this.me(s), v.bookId));
  }

  @SubscribeMessage('book:unpublish')
  unpublish(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('book:unpublish', b, v => this.books.unpublish(this.me(s), v.bookId));
  }

  @SubscribeMessage('book:send')
  send(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'book:send', b, async (v, rt, me) => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      return this.books.send(rt, me.id, v.bookId);
    });
  }
}
