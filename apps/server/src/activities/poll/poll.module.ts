import { Module } from '@nestjs/common';
import { ChatModule } from '../../chat/chat.module.js';
import { MessagesModule } from '../../chat/messages.module.js';
import { MediaModule } from '../../media/media.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { ChatPolls } from './chat-poll.service.js';
import { PollGateway } from './poll.gateway.js';
import { PollActivity } from './poll.service.js';

@Module({
  imports: [MessagesModule, MediaModule, RealtimeModule, ChatModule],
  providers: [PollActivity, ChatPolls, PollGateway],
})
export class PollModule {}
