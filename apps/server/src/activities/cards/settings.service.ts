// The host's choices at the card table, whatever the game: the robots' level, the number of seats of each game, the
// way of dealing of the games dealt « à l'ancienne ». (A game's own settings and options are its module's: the
// Hold'em's rules, the Coinche's target, the Tarot's tricks and trumps' pictures.)
import { Injectable } from '@nestjs/common';
import { Bots } from '@slopesque/engines';
import { CARD_PLAYERS, type BotLevel, type CardGameKey, type DealMode } from '@slopesque/shared';
import { UserError } from '../../errors.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { requireHost } from '../../rooms/room-rules.js';
import { CardsTable } from './table.service.js';

@Injectable()
export class CardsSettings {
  constructor(
    private readonly voice: RoomVoice,
    private readonly table: CardsTable,
  ) {}

  /** The robots' level at the card games. */
  async bots(rt: RoomRt, me: string, level: BotLevel) {
    requireHost(rt, me);
    await this.table.saveSettings(rt, { bots: level });
    await this.voice.say(rt, `Robots des cartes : niveau ${Bots.LEVELS[level]}.`);
    await this.table.emit(rt);
  }

  /** The number of seats for a game (robots complete them), from its next round; never fewer than the players seated
   *  at its table (openspec: fix-seating-order). */
  async players(rt: RoomRt, me: string, game: CardGameKey, players: number) {
    requireHost(rt, me);
    const g = this.table.game(game);
    if (!(CARD_PLAYERS[game] as readonly number[]).includes(players)) throw new UserError(g.seatsRule);
    const why = this.table.seating.tooFew(rt, game, players);
    if (why) throw new UserError(why);
    await this.table.saveSettings(rt, { [game]: players });
    if (!this.table.inRound(rt) && rt.slots.cards.game === game) await this.table.seating.prepare(rt, game);
    const later = this.table.inRound(rt) ? `, à partir de ${g.nextRound}` : '';
    await this.voice.say(rt, `${g.name} à ${players} joueurs${later} : des robots complètent les places libres.`);
    await this.table.emit(rt);
  }

  /** The way of dealing of the games that declare it (CardGame.classicDeal: the Tarot, the Coinche), from the next
   *  deal: random, or as at a table. */
  async dealMode(rt: RoomRt, me: string, mode: DealMode) {
    requireHost(rt, me);
    if (!this.table.all().some(g => g.classicDeal)) throw new UserError("Aucun jeu ne se distribue à l'ancienne.");
    await this.table.saveSettings(rt, { dealMode: mode });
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
