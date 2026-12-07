// The Propositions (openspec: add-proposals-app): a module without an activity — the room's small forum, published
// from the personal app (a Texte riche document prepared by the RichTextModule's DocPrep), rated in crowns, announced
// in the chat.
import { Module } from '@nestjs/common';
import { MessagesModule } from '../../messages/messages.module.js';
import { MediaModule } from '../../media/media.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { RichTextModule } from '../richtext/richtext.module.js';
import { ProposalsGateway } from './proposals.gateway.js';
import { ProposalsPurge } from './proposals-purge.service.js';
import { ProposalsService } from './proposals.service.js';

@Module({
  imports: [MessagesModule, MediaModule, RealtimeModule, RichTextModule],
  providers: [ProposalsService, ProposalsPurge, ProposalsGateway],
})
export class ProposalsModule {}
