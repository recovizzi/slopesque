// Choosing and switching a room's activity (openspec: game-session): /activity — the host switches at once, another
// player proposes it to a vote (its outcome registered here). A switch: each activity cancels its round (said in the
// chat) or carries it on elsewhere, the one chosen prepares its format; then a new session, saved and said. A service
// of the core: an activity switches too when a round starts from elsewhere (« Distribuer » from the chat). It knows
// the activities only through Nest's discovery (Activities), never by their classes, so any activity may inject it
// without a cycle (design decision 12: no switch installed from outside).
import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { ActivityChoice } from '@slopesque/shared';
import type { Account } from '../accounts/accounts.service.js';
import { UserError } from '../errors.js';
import { Activities } from './activities.service.js';
import { RoomEvents } from './room-events.js';
import { RoomMembers } from './room-members.service.js';
import { RoomRegistry } from './room-registry.js';
import type { RoomRt } from './room-rt.js';
import { activityOf, scopeOf } from './room-rules.js';
import { RoomVoice } from './room-voice.service.js';
import { Votes } from './votes.service.js';

@Injectable()
export class ActivitySwitch implements OnModuleInit {
  constructor(
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly activities: Activities,
    private readonly voice: RoomVoice,
    private readonly votes: Votes,
    private readonly members: RoomMembers,
  ) {}

  onModuleInit() {
    this.votes.on('activity', async (rt, v) => {
      // the vote in memory, launched by this server with a choice checked by the protocol (never read from its row)
      if (v.choice) await this.to(rt, v.choice as ActivityChoice);
    });
  }

  /** /activity: the host changes it at once; another player proposes it to a vote. Said with its name and format
   *  (« Tarot à 5 »), as its activity says it. The choice that would change nothing is refused (« Déjà en cours :
   *  Tarot à 5. »): the panel greys it first. */
  async choose(rt: RoomRt, me: Account, choice: ActivityChoice): Promise<'applied' | 'vote'> {
    if (!this.activities.ready(choice)) throw new UserError('Cette activité arrive bientôt.');
    const unchanged = this.activities.unchanged(rt, choice);
    if (unchanged) throw new UserError(`Déjà en cours : ${unchanged}.`);
    const refused = this.activities.refused(rt, choice);
    if (refused) throw new UserError(refused);
    const label = this.activities.label(choice);
    if (rt.room.hostId === me.id) {
      await this.to(rt, choice);
      await this.voice.say(rt, `${me.name} passe à ${label}.`, true);
      return 'applied';
    }
    await this.votes.launch(rt, { kind: 'activity', by: me.id, choice, label: `propose de passer à ${label}` });
    return 'vote';
  }

  /** A round starts from another activity (« Distribuer » from the chat…): the room switches to its activity first. */
  async enter(rt: RoomRt, choice: ActivityChoice) {
    if (activityOf(rt).activity !== choice.activity) await this.to(rt, choice, true);
  }

  /** The activity changes: each activity cancels its round (said in the chat) or carries it on elsewhere — the one
   *  chosen keeps its own (a round that just started switches to its activity) —, and nobody is a player any more:
   *  each one takes part again (« Participer », « Prendre une place »: openspec fix-seating-order); then a new
   *  session. Another format of the same activity changes none of it, nor a round that just started from elsewhere
   *  (`started`: its players stay players). */
  async to(rt: RoomRt, choice: ActivityChoice, started = false) {
    const all = this.activities.all();
    if (!this.activities.same(activityOf(rt), choice)) {
      const lost: string[] = [];
      for (const a of all) {
        const l = await a.cancel?.(rt, choice);
        if (l) lost.push(l);
      }
      const verb = lost.length > 1 ? 'sont annulés' : 'est annulé(e)';
      if (lost.length) await this.voice.say(rt, `Changement d'activité : ${lost.join(' et ')} en cours ${verb}.`, true);
      if (!started) await this.members.clearPlaying(rt); // a round started elsewhere keeps its players
    }
    for (const a of all) await a.choose?.(rt, choice);
    const scope = ((rt.room.rules.scope as number | undefined) ?? 0) + 1; // a new session
    rt.room = { ...rt.room, rules: { ...rt.room.rules, activity: choice } };
    await this.rooms.saveRules(rt, 'scope', scope); // writes both in one go
    this.events.emit(rt, { type: 'activity', activity: choice, scope: scopeOf(rt) });
    for (const a of all) await a.chosen?.(rt, choice);
  }
}
