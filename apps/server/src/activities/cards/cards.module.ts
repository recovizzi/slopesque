// The card table, shared by the card games (cards/tdc, tarot, holdem, coinche: each its own module, whose CardGame the
// table finds by Nest's discovery, with its own intents and options).
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { CardsActivity } from './cards.activity.js';
import { CardsGateway } from './cards.gateway.js';
import { CardsSettings } from './settings.service.js';
import { CardsTable } from './table.service.js';

@Module({
  imports: [RealtimeModule, DiscoveryModule],
  providers: [CardsTable, CardsActivity, CardsSettings, CardsGateway],
  exports: [CardsTable],
})
export class CardsModule {}
