// The Sondage (openspec: add-poll-app, remove-poll-activity): a module without an activity — the polls of the chat,
// posted from the personal app, their pictures and their clocks.
import { Module } from '@nestjs/common';
import { ChatModule } from '../../chat/chat.module.js';
import { MessagesModule } from '../../messages/messages.module.js';
import { MediaModule } from '../../media/media.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { ChatPolls } from './chat-poll.service.js';
import { PollDrafts } from './poll-drafts.service.js';
import { PollGateway } from './poll.gateway.js';

@Module({
  imports: [MessagesModule, MediaModule, RealtimeModule, ChatModule],
  providers: [PollDrafts, ChatPolls, PollGateway],
})
export class PollModule {}
