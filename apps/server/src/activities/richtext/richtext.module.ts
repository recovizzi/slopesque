// The Texte riche (openspec: add-richtext-app): a module without an activity — the documents of the chat, sent from
// the personal app, their pictures and their edits.
import { Module } from '@nestjs/common';
import { ChatModule } from '../../chat/chat.module.js';
import { MessagesModule } from '../../chat/messages.module.js';
import { MediaModule } from '../../media/media.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { ChatDocs } from './chat-docs.service.js';
import { DocGateway } from './doc.gateway.js';

@Module({
  imports: [MessagesModule, MediaModule, RealtimeModule, ChatModule],
  providers: [ChatDocs, DocGateway],
})
export class RichTextModule {}
