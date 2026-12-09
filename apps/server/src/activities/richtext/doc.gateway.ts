// The Texte riche documents (openspec: add-richtext-app): sent into the chat by any player, edited by their author.
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner, SLOW_DOWN } from '../../realtime/intent-runner.js';
import { ChatDocs } from './chat-docs.service.js';

@WebSocketGateway()
export class DocGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly docs: ChatDocs,
  ) {}

  @SubscribeMessage('doc:post')
  post(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'doc:post', b, async (v, rt, me) => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      return this.docs.post(rt, me.id, v.doc);
    });
  }

  @SubscribeMessage('doc:start-edit')
  open(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'doc:start-edit', b, (v, rt, me) => this.docs.open(rt, me.id, v.id));
  }

  @SubscribeMessage('doc:edit')
  edit(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'doc:edit', b, async (v, rt, me) => {
      await this.intents.limit(s, 'messages', SLOW_DOWN.messages);
      return this.docs.edit(rt, me.id, v.id, v.doc);
    });
  }
}
