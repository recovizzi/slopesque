// The polls of the chat (openspec: add-poll-app, remove-poll-activity): posted by any player, answered once, ended by
// their author.
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { ChatPolls } from './chat-poll.service.js';

const SLOW_POLLS = 'Doucement : trop de sondages.';

@WebSocketGateway()
export class PollGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly chatPolls: ChatPolls,
  ) {}

  @SubscribeMessage('poll:post')
  post(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'poll:post', b, async (v, rt, me) => {
      await this.intents.limit(s, 'polls', SLOW_POLLS);
      return this.chatPolls.post(rt, me.id, v);
    });
  }

  @SubscribeMessage('poll:answer')
  answer(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'poll:answer', b, (v, rt, me) => this.chatPolls.answer(rt, me.id, v.id, v.answer));
  }

  @SubscribeMessage('poll:end')
  end(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'poll:end', b, (v, rt, me) => this.chatPolls.end(rt, me.id, v.id));
  }
}
