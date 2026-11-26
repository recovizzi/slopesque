// The card table, shared by the card games (cards/tdc, tarot, holdem, coinche: each its own module, whose CardGame the
// table finds by Nest's discovery).
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { CoreModule } from '../../core.module.js';
import { RealtimeModule } from '../../realtime/realtime.module.js';
import { CardsActivity } from './cards.activity.js';
import { CardsGateway } from './cards.gateway.js';
import { CardsSettings } from './settings.service.js';
import { CardsTable } from './table.service.js';

@Module({ imports: [CoreModule, RealtimeModule, DiscoveryModule],
  providers: [CardsTable, CardsActivity, CardsSettings, CardsGateway], exports: [CardsTable] })
export class CardsModule {}
