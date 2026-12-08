// The Propositions' intents (openspec: add-proposals-app), each in the player's room: read (a page, one in full, the
// CSV export), published and edited (the `proposals` rate), deleted, rated (the reactions' rate).
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway } from '@nestjs/websockets';
import type { AppSocket } from '../../realtime/socket-types.js';
import { IntentRunner, SLOW_DOWN } from '../../realtime/intent-runner.js';
import { ProposalsService } from './proposals.service.js';

const SLOW_PROPOSALS = 'Doucement : trop de propositions.';

@WebSocketGateway()
export class ProposalsGateway {
  constructor(
    private readonly intents: IntentRunner,
    private readonly proposals: ProposalsService,
  ) {}

  @SubscribeMessage('proposal:list')
  list(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:list', b, (v, rt, me) => this.proposals.list(rt, me.id, v.sort, v.offset));
  }

  @SubscribeMessage('proposal:get')
  get(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:get', b, (v, rt, me) => this.proposals.get(rt, me.id, v.id));
  }

  @SubscribeMessage('proposal:post')
  post(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:post', b, async (v, rt, me) => {
      await this.intents.limit(s, 'proposals', SLOW_PROPOSALS);
      return this.proposals.post(rt, me.id, v.doc);
    });
  }

  @SubscribeMessage('proposal:start-edit')
  open(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:start-edit', b, (v, rt, me) => this.proposals.open(rt, me.id, v.id));
  }

  @SubscribeMessage('proposal:edit')
  edit(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:edit', b, async (v, rt, me) => {
      await this.intents.limit(s, 'proposals', SLOW_PROPOSALS);
      return this.proposals.edit(rt, me.id, v.id, v.doc);
    });
  }

  @SubscribeMessage('proposal:remove')
  delete(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:remove', b, (v, rt, me) => this.proposals.delete(rt, me.id, v.id));
  }

  @SubscribeMessage('proposal:rate')
  rate(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:rate', b, async (v, rt, me) => {
      await this.intents.limit(s, 'reactions', SLOW_DOWN.reactions);
      return this.proposals.rate(rt, me.id, v.id, v.value);
    });
  }

  @SubscribeMessage('proposal:export')
  export(@ConnectedSocket() s: AppSocket, @MessageBody() b: unknown) {
    return this.intents.inRoom(s, 'proposal:export', b, (_v, rt, me) => this.proposals.export(rt, me.id));
  }
}
