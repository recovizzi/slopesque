// The card table, shared by the card games (cards/tdc, tarot, holdem, coinche: each its own module, whose CardGame the
// table finds by Nest's discovery, with its own intents and options), and the lifecycle of their rounds (rounds.ts:
// the count writes the scores and the Palmarès); the cards' look (the players' creations the host chose:
// look.service.ts).
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { DecksModule } from '../../decks/decks.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { PalmaresModule } from '../palmares/palmares.module.js';
import { CardsActivity } from './cards.activity.js';
import { CardsGateway } from './cards.gateway.js';
import { TableLook } from './look.service.js';
import { CardsSettings } from './settings.service.js';
import { CardsTable } from './table.service.js';

@Module({
  imports: [RealtimeModule, DiscoveryModule, DecksModule, PalmaresModule],
  providers: [CardsTable, CardsActivity, CardsSettings, CardsGateway, TableLook],
  exports: [CardsTable],
})
export class CardsModule {}
