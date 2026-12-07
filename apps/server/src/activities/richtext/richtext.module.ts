// The Texte riche (openspec: add-richtext-app): a module without an activity — the documents of the chat, sent from
// the personal app, their pictures and their edits; and the preparation of a document (DocPrep), shared with every
// host of the Texte riche (add-proposals-app).
import { Module } from '@nestjs/common';
import { ChatModule } from '../../chat/chat.module.js';
import { MessagesModule } from '../../messages/messages.module.js';
import { MediaModule } from '../../media/media.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { ChatDocs } from './chat-docs.service.js';
import { DocPrep } from './doc-prep.service.js';
import { DocGateway } from './doc.gateway.js';

@Module({
  imports: [MessagesModule, MediaModule, RealtimeModule, ChatModule],
  providers: [DocPrep, ChatDocs, DocGateway],
  exports: [DocPrep],
})
export class RichTextModule {}
