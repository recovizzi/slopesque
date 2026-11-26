import { Module } from '@nestjs/common';
import { MediaModule } from '../../../media/media.module.js';
import { RealtimeModule } from '../../../realtime/realtime.module.js';
import { PalmaresModule } from '../../palmares/palmares.module.js';
import { CardsModule } from '../cards.module.js';
import { TarotOptions } from './options.service.js';
import { TarotGateway } from './tarot.gateway.js';
import { TarotGame } from './tarot.service.js';

@Module({
  imports: [MediaModule, RealtimeModule, CardsModule, PalmaresModule],
  providers: [TarotGame, TarotOptions, TarotGateway],
})
export class TarotModule {}
