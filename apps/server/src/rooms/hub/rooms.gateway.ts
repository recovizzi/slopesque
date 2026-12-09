// The rooms' intents (openspec: game-session, chat-activity): check a key, join, leave; the host, /hote, /activity,
// the votes of the chat, /credit-social, « Réinitialiser la partie ».
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import { ROOM_UNKNOWN } from '@slopesque/shared';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner } from '../../realtime/intent-runner.js';
import { ActivitySwitch } from '../activity-switch.service.js';
import { RoomHost } from './room-host.service.js';
import { RoomHub } from './room-hub.service.js';
import { RoomStore } from '../room-store.service.js';
import { Scores } from '../scores.service.js';
import { SocialCredit } from './social-credit.service.js';
import { Votes } from '../votes.service.js';

const SLOW_JOINS = 'Trop de salons essayés : attends une minute.';

@WebSocketGateway()
export class RoomsGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly hub: RoomHub,
    private readonly store: RoomStore,
    private readonly votes: Votes,
    private readonly host: RoomHost,
    private readonly switcher: ActivitySwitch,
    private readonly credits: SocialCredit,
    private readonly scores: Scores,
  ) {}

  @SubscribeMessage('room:check')
  check(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('room:check', b, async v => {
      await this.intents.limit(s, 'joins', SLOW_JOINS);
      return (await this.store.byKey(v.key)) ? 'ok' : ROOM_UNKNOWN;
    });
  }

  @SubscribeMessage('room:join')
  join(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('room:join', b, async v => {
      await this.intents.limit(s, 'joins', SLOW_JOINS);
      return this.hub.join(s, v.key, v.after);
    });
  }

  @SubscribeMessage('room:leave')
  leave(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.run('room:leave', b, async () => this.hub.leave(s));
  }

  @SubscribeMessage('host:give')
  giveHost(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'host:give', b, (v, rt, me) => this.host.give(rt, me.id, v.to));
  }

  @SubscribeMessage('host:ask')
  askHost(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'host:ask', b, (_v, rt, me) => this.host.ask(rt, me));
  }

  @SubscribeMessage('activity:choose')
  chooseActivity(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'activity:choose', b, (v, rt, me) => this.switcher.choose(rt, me, v.choice));
  }

  @SubscribeMessage('vote:cast')
  castVote(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'vote:cast', b, (v, rt, me) => this.votes.cast(rt, me.id, v.id, v.yes));
  }

  @SubscribeMessage('credit:give')
  credit(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'credit:give', b, (v, rt, me) => this.credits.give(rt, me.id, v.to, v.delta));
  }

  @SubscribeMessage('score:reset')
  gameReset(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'score:reset', b, (_v, rt, me) => this.scores.reset(rt, me.id));
  }
}
