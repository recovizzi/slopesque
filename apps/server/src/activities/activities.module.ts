// The activities (refactor-architecture, design decision 12): each one a module whose Activity is marked
// @RoomActivity() and each card game a module whose CardGame is marked @TableGame(); Nest's discovery lists them
// (rooms/activities.service.ts, cards/table.service.ts). Importing a module here is its only registration; the order
// of the activities is the protocol's (activityChoice), not this list's.
// The Effects, the Palmarès, the Sondage, the Texte riche and the Propositions are modules without being activities:
// nobody chooses them with /activity, they have no round a switch cancels — an effect plays over any activity, the
// Palmarès records the rounds of several, a poll or a document of the chat lives in its message, a proposition in the
// room (openspec: remove-poll-activity, add-richtext-app, add-proposals-app).
import { Module } from '@nestjs/common';
import { CardsModule } from './cards/cards.module.js';
import { CoincheModule } from './cards/coinche/coinche.module.js';
import { HoldemModule } from './cards/holdem/holdem.module.js';
import { TarotModule } from './cards/tarot/tarot.module.js';
import { TdcModule } from './cards/tdc/tdc.module.js';
import { ChatActivityModule } from './chat/chat-activity.module.js';
import { DiskModule } from './disk/disk.module.js';
import { EffectsModule } from './effects/effects.module.js';
import { PalmaresModule } from './palmares/palmares.module.js';
import { PollModule } from './poll/poll.module.js';
import { ProposalsModule } from './proposals/proposals.module.js';
import { RichTextModule } from './richtext/richtext.module.js';
import { WheelModule } from './wheel/wheel.module.js';

@Module({
  imports: [
    ChatActivityModule,
    DiskModule,
    PollModule,
    RichTextModule,
    ProposalsModule,
    WheelModule,
    CardsModule,
    TdcModule,
    TarotModule,
    HoldemModule,
    CoincheModule,
    EffectsModule,
    PalmaresModule,
  ],
})
export class ActivitiesModule {}
