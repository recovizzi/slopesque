// The Cartes activity (openspec: define-game-concept, Cartes): the table of the game chosen with the activity, its
// round cancelled when another activity or game is chosen, players taking a robot's seat or leaving it, /kick.
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { Table } from '@slopesque/engines';
import { cardGameOf, choiceLabel, READY_CARD_GAMES, type ActivityChoice } from '@slopesque/shared';
import type { Account } from '../../accounts/accounts.service.js';
import { UserError } from '../../errors.js';
import { RoomActivity, type Activity } from '../../rooms/activity.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { RoomMembers } from '../../rooms/room-members.service.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { activityOf, requireHost } from '../../rooms/room-rules.js';
import { Votes } from '../../rooms/votes.service.js';
import { TableLook } from './look.service.js';
import { SEATS_FREED, type CardMove } from './table.js';
import { CardsTable } from './table.service.js';

@RoomActivity()
@Injectable()
export class CardsActivity implements Activity, OnModuleInit {
  readonly key = 'cards';

  constructor(
    private readonly rooms: RoomRegistry,
    private readonly voice: RoomVoice,
    private readonly members: RoomMembers,
    private readonly table: CardsTable,
    private readonly votes: Votes,
    private readonly look: TableLook,
  ) {}

  /** What an accepted /kick does: the late player leaves the table. */
  onModuleInit() {
    this.votes.on('kick', async (rt, v) => {
      if (!v.target) return;
      await this.voice.say(rt, `${await this.members.nameOf(rt, v.target)} doit quitter la table : vote accepté.`);
      await this.leave(rt, v.target);
    });
  }

  /** The game chosen, with its number of players when it has several and one was chosen (« Tarot à 5 », « Trou du
   *  cul à 6 », « Coinche »). */
  label(c: ActivityChoice) {
    return choiceLabel(c);
  }
  /** What the table plays beyond the activity: each game's number of seats (the host's, or chosen with the game). */
  played(rt: RoomRt) {
    return { seats: rt.slots.cards.settings };
  }
  /** Only the games the table plays so far (READY_CARD_GAMES). */
  ready(c: ActivityChoice) {
    return READY_CARD_GAMES.includes(cardGameOf(c));
  }
  /** Another game is another session: its round is cancelled. */
  session(c: ActivityChoice) {
    return cardGameOf(c);
  }

  init(rt: RoomRt) {
    this.table.init(rt);
  }

  /** What the table takes back from the database (its settings, the cards' look chosen); a game running when the
   *  server stopped is lost, and its seats with it: a room loaded at the card table has no player seated (openspec:
   *  fix-seating-order), so nobody is still counted a player. */
  async restore(rt: RoomRt) {
    await this.table.restore(rt);
    if (activityOf(rt).activity === 'cards')
      for (const u of await this.members.playing(rt)) await this.members.setPlaying(rt, u, false);
    await this.look.snapshot(rt);
    const live = this.rooms.wasLive(rt, 'cards');
    return live ? (this.table.find(live)?.round ?? 'la partie de cartes') : null;
  }

  view(rt: RoomRt, me: string) {
    return { cards: this.table.view(rt, me) };
  }

  /** « @activity »: the players seated at the table, connected or not (a seat is kept until /kick), no robot, no
   *  spectator. */
  participants(rt: RoomRt) {
    return this.table.seating.seated(rt);
  }

  /** The room switches to another activity, another game, or another activity and back (openspec: fix-seating-order):
   *  the round is cancelled and every seat freed — unless the switch brings the room to the round just dealt from
   *  elsewhere (« Distribuer » from the chat), which goes on with its seats. */
  async cancel(rt: RoomRt, to: ActivityChoice) {
    const c = rt.slots.cards,
      round = this.table.inRound(rt);
    if (round && to.activity === 'cards' && to.cardGame === c.game) return null;
    let lost: string | null = null;
    if (round) {
      if (c.robot) {
        clearTimeout(c.robot);
        c.robot = null;
      }
      if (c.late) {
        clearTimeout(c.late);
        c.late = null;
      }
      lost = this.table.game(c.game).round;
      this.table.clear(rt);
      c.paid = {};
      c.settled = false;
      await this.rooms.setLive(rt, 'cards', null);
    }
    const other = to.activity === 'cards' && to.cardGame !== c.game;
    const freed = await this.table.seating.free(rt, c.game, other ? SEATS_FREED.game : SEATS_FREED.activity);
    if (round || freed) await this.table.emit(rt);
    return lost;
  }

  /** The game chosen, with its number of players (null: the table's), kept as the host's « Joueurs » of Partie: its
   *  table, prepared at once (from the next deal while one of this game is played); the game kept with the room
   *  (`cardGame`, written when it changes), for « Cartes » chosen without a game, even after a restart (openspec:
   *  update-chat-commands, decisions 4 and 8). */
  async choose(rt: RoomRt, to: ActivityChoice) {
    if (to.activity !== 'cards') return;
    if (to.players !== null && rt.slots.cards.settings[to.cardGame] !== to.players)
      await this.table.saveSettings(rt, { [to.cardGame]: to.players });
    await this.table.seating.prepare(rt, to.cardGame);
    if (rt.room.rules.cardGame !== to.cardGame) await this.rooms.saveRules(rt, { cardGame: to.cardGame });
  }
  /** A number of seats chosen with the game: never fewer than the players seated (openspec: fix-seating-order). */
  refuse(rt: RoomRt, to: ActivityChoice) {
    return to.activity === 'cards' && to.players !== null
      ? this.table.seating.tooFew(rt, to.cardGame, to.players)
      : null;
  }
  async chosen(rt: RoomRt, to: ActivityChoice) {
    if (to.activity === 'cards') await this.table.emit(rt);
  }

  /** « Distribuer » (host): a new round of the game chosen with the activity. */
  async deal(rt: RoomRt, me: string) {
    requireHost(rt, me);
    await this.table.game(cardGameOf(activityOf(rt))).deal(rt);
  }

  async move(rt: RoomRt, me: string, move: CardMove) {
    await this.table.current(rt).move(rt, me, move);
  }

  /** Watching: take a seat a robot plays (my own first, each time I come back); its hand and this round's points
   *  become mine. None (openspec: fix-seating-order, « Une table complète : attendre une place »): I wait for the next
   *  deal, behind those already waiting (unless my own seat is free) — at once while no deal is on the table (the
   *  table grown, up to the game's largest size); never at the Hold'em (« full »). */
  async join(rt: RoomRt, me: Account): Promise<'ok' | 'full' | 'waiting'> {
    const c = rt.slots.cards,
      game = this.table.current(rt);
    if (Table.seatOfUser(c.seats, me.id)) return 'ok';
    if (c.waiting.includes(me.id)) return 'waiting';
    const own = Table.seatFor(c.seats, me.id)?.held === me.id,
      r = c.waiting.length && !own && !game.noWaiting ? 'full' : await this.table.seating.sit(rt, me.id);
    if (r === 'seated') return 'ok';
    if (r === 'full') return game.noWaiting ? 'full' : this.wait(rt, me);
    const inRound = this.table.inRound(rt);
    const hand = inRound ? ' et joue sa main en cours : les points de la manche seront les siens' : '';
    await this.voice.say(
      rt,
      r.was.held === me.id ? `${me.name} reprend sa place.` : `${me.name} prend la place de ${r.was.name}${hand}.`,
    );
    await this.table.after(rt, this.table.turnOf(rt));
    return 'ok';
  }
  /** No robot's seat for me: on the wait list; while no deal is on the table the table grows for me at once. */
  private async wait(rt: RoomRt, me: Account) {
    const c = rt.slots.cards;
    c.waiting = [...c.waiting, me.id];
    if (!this.table.dealt(rt)) await this.table.seating.prepare(rt, c.game);
    const waiting = c.waiting.includes(me.id);
    if (waiting) await this.voice.say(rt, `${me.name} attend une place à la table.`);
    await this.table.emit(rt);
    return waiting ? 'waiting' : 'ok';
  }

  /** « Quitter la table »: a robot plays my seat (while no deal is on the table, the first player waiting takes it);
   *  waiting: « Ne plus attendre ». */
  async leave(rt: RoomRt, user: string) {
    const c = rt.slots.cards;
    if (c.waiting.includes(user)) return this.unwait(rt, user);
    if (!Table.seatOfUser(c.seats, user)) return;
    const inRound = this.table.inRound(rt);
    c.seats = Table.leave(c.seats, user, inRound, this.table.botNames(rt));
    await this.members.setPlaying(rt, user, false);
    const name = await this.members.nameOf(rt, user);
    await this.voice.say(
      rt,
      inRound
        ? `${name} quitte la table : un robot finit la manche à sa place (les points de la manche restent les siens).`
        : `${name} quitte la table : un robot prend sa place.`,
    );
    if (!this.table.dealt(rt)) await this.table.seating.seatWaiting(rt);
    await this.table.after(rt, this.table.turnOf(rt));
  }
  private async unwait(rt: RoomRt, user: string) {
    const c = rt.slots.cards;
    c.waiting = c.waiting.filter(u => u !== user);
    await this.voice.say(rt, `${await this.members.nameOf(rt, user)} n'attend plus de place à la table.`);
    await this.table.emit(rt);
  }
  /** Away from the room (his last connection gone): no longer waiting for a seat (a seat taken is kept until /kick). */
  async left(rt: RoomRt, id: string) {
    if (rt.slots.cards.waiting.includes(id)) await this.unwait(rt, id);
  }

  /** /kick (or the button on his seat): a vote to make the late player leave the table. */
  async askKick(rt: RoomRt, me: string, name: string | null): Promise<'vote'> {
    const playing = activityOf(rt).activity === 'cards' && this.table.inRound(rt);
    if (!playing) throw new UserError('/kick ne sert que pendant une partie de cartes.');
    const late = this.table.lateSeat(rt);
    const lateName = late ? await this.members.nameOf(rt, late.user) : '';
    if (name && (!late || lateName.toLowerCase() !== name.toLowerCase())) {
      throw new UserError(
        `${name} ne fait pas attendre la table : seul le joueur dont le tour dure depuis 30 s peut être exclu.`,
      );
    }
    if (!late)
      throw new UserError('Personne ne fait attendre la table : /kick vise le joueur dont le tour dure depuis 30 s.');
    const label = `propose d'exclure ${lateName} de la table : son tour dure depuis ${late.secs} s`;
    await this.votes.launch(rt, { kind: 'kick', by: me, target: late.user, label });
    return 'vote';
  }
}
