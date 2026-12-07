// The rankings of a room (openspec: game-session): a ranking per game (its scoreKey) in each member's row;
// « Réinitialiser la partie » puts the one of the game being played back to zero (the others, and the Palmarès, kept).
import { Injectable } from '@nestjs/common';
import { SCORE_NAMES, scoreKey } from '@slopesque/shared';
import { UserError } from '../errors.js';
import { Activities } from './activities.service.js';
import { RoomEvents } from './room-events.js';
import { RoomMembers } from './room-members.service.js';
import type { RoomRt } from './room-rt.js';
import { activityOf, requireHost } from './room-rules.js';
import { RoomVoice } from './room-voice.service.js';

@Injectable()
export class Scores {
  constructor(
    private readonly activities: Activities,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
    private readonly events: RoomEvents,
  ) {}

  /** A player's points in one game's ranking (its scoreKey). */
  async add(rt: RoomRt, user: string, game: string, pts: number) {
    await this.members.addScore(rt.room.id, user, game, pts);
  }

  /** « Réinitialiser la partie »: the ranking of the game being played back to zero (the others, and the Palmarès,
   *  kept); its activity starts again from its first round (the Demi-disque). */
  async reset(rt: RoomRt, me: string) {
    requireHost(rt, me);
    const key = scoreKey(activityOf(rt));
    if (!key) throw new UserError("Cette activité n'a pas de classement.");
    await this.members.clearScores(rt.room.id, key);
    await this.activities.of(activityOf(rt).activity)?.reset?.(rt);
    for (const member of await this.members.list(rt)) this.events.emit(rt, { type: 'member', member }); // the absent ones too
    await this.voice.say(rt, `Le classement ${SCORE_NAMES[key]} est remis à zéro (le palmarès est gardé).`);
  }
}
