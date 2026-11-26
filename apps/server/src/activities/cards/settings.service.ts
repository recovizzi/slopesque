// The host's choices at the card table, whatever the game: the robots' level, the number of seats of each game, the
// way of dealing. (A game's own options are its module's: the Tarot's tricks and trumps' pictures, cards/tarot.)
import { Injectable } from '@nestjs/common';
import { TarotAI } from '@slopesque/engines';
import { CARD_PLAYERS, type CardGameKey } from '@slopesque/shared';
import { UserError } from '../../errors.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { CardsTable } from './table.service.js';

@Injectable()
export class CardsSettings {
  constructor(
    private readonly rooms: RoomRegistry,
    private readonly voice: RoomVoice,
    private readonly table: CardsTable,
  ) {}

  /** The robots' level at the card games. */
  async bots(rt: RoomRt, me: string, level: TarotAI.Level) {
    this.rooms.hostOnly(rt, me);
    rt.slots.cards.settings = { ...rt.slots.cards.settings, bots: level };
    await this.rooms.saveRules(rt, 'cards', rt.slots.cards.settings);
    await this.voice.say(rt, `Robots des cartes : niveau ${TarotAI.LEVELS[level]}.`);
    await this.table.emit(rt);
  }

  /** The number of seats for a game (robots complete them), from its next round. */
  async players(rt: RoomRt, me: string, game: CardGameKey, players: number) {
    this.rooms.hostOnly(rt, me);
    const g = this.table.game(game);
    if (!(CARD_PLAYERS[game] as readonly number[]).includes(players)) throw new UserError(g.seatsRule);
    rt.slots.cards.settings = { ...rt.slots.cards.settings, [game]: players };
    await this.rooms.saveRules(rt, 'cards', rt.slots.cards.settings);
    if (!this.table.inRound(rt)) this.table.prepare(rt, game);
    const later = this.table.inRound(rt) ? `, à partir de ${g.nextRound}` : '';
    await this.voice.say(rt, `${g.name} à ${players} joueurs${later} : des robots complètent les places libres.`);
    await this.table.emit(rt);
  }

  /** The way of dealing at the Tarot and the Coinche (from the next deal): random, or as at a table. */
  async dealMode(rt: RoomRt, me: string, mode: 'random' | 'classic') {
    this.rooms.hostOnly(rt, me);
    rt.slots.cards.settings = { ...rt.slots.cards.settings, dealMode: mode };
    await this.rooms.saveRules(rt, 'cards', rt.slots.cards.settings);
    await this.voice.say(
      rt,
      mode === 'classic'
        ? "Distribution à l'ancienne : les plis ramassés, coupés, distribués par paquets (plus de mains déséquilibrées), " +
            'à partir de la donne suivante.'
        : 'Distribution aléatoire : le paquet mélangé à chaque donne, à partir de la donne suivante.',
    );
    await this.table.emit(rt);
  }
}
