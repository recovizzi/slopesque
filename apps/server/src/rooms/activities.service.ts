// The activities, as the room's core knows them (design decision 12): every provider marked @RoomActivity(), listed by
// Nest's discovery once every module is instantiated — importing an activity's module is its only registration.
// Discovery rather than a multi-provider: Nest has no multi-provider, and a factory gathering them would be a list
// written by hand again; discovery also leaves this core free of any import of an activity (no cycle: the activities
// may inject the core's services, the ActivitySwitch included).
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import {
  ACTIVITY_NAMES,
  READY_ACTIVITIES,
  resolveChoice,
  sameChoice,
  type ActivityChoice,
  type PlayedFormats,
} from '@slopesque/shared';
import { discovered } from '../discovered.js';
import { RoomActivity, type Activity } from './activity.js';
import { RoomRegistry } from './room-registry.js';
import type { RoomRt } from './room-rt.js';
import { activityOf } from './room-rules.js';

const isActivity = (x: unknown): x is Activity =>
  typeof x === 'object' && x !== null && 'key' in x && 'label' in x && 'view' in x;

/** The protocol's order of the activities (chat, disk, wheel, cards): the hub runs them in it, so the
 *  rounds a switch cancels are said in it (« le tour du Demi-disque et la manche du Trou du cul sont annulés »). */
const ORDER: readonly string[] = Object.keys(ACTIVITY_NAMES);

@Injectable()
export class Activities implements OnModuleInit {
  private list: readonly Activity[] | null = null;

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly rooms: RoomRegistry,
  ) {}

  onModuleInit() {
    const found = discovered(this.discovery, RoomActivity, isActivity, 'an Activity');
    const keys = found.map(a => a.key),
      twice = keys.find((k, i) => keys.indexOf(k) !== i);
    if (twice) throw new Error(`Two activities play « ${twice} ».`);
    this.list = found.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
  }

  /** Every activity, in the protocol's order. */
  all(): readonly Activity[] {
    if (!this.list) throw new Error('The activities are listed once the modules are initialised (onModuleInit).');
    return this.list;
  }

  /** The activity that plays this key (none if its module isn't imported). */
  of(key: string) {
    return this.all().find(a => a.key === key);
  }

  /** The activity and its format in words (« Tarot à 5 »), for the chat. */
  label(choice: ActivityChoice) {
    return this.of(choice.activity)?.label(choice) ?? choice.activity;
  }

  /** The activity can be played now (READY_ACTIVITIES) and its format too. */
  ready(choice: ActivityChoice) {
    return READY_ACTIVITIES.includes(choice.activity) && (this.of(choice.activity)?.ready?.(choice) ?? true);
  }

  /** Why the choice can't be made now (its activity's answer), or null. */
  refused(rt: RoomRt, choice: ActivityChoice) {
    return this.of(choice.activity)?.refuse?.(rt, choice) ?? null;
  }

  /** Who takes part in the activity played now (« @activity »): its own answer, else the members present. */
  participants(rt: RoomRt): readonly string[] {
    return this.of(activityOf(rt).activity)?.participants?.(rt) ?? this.rooms.connected(rt);
  }

  /** Two choices are the same session (no round cancelled between them): the same activity, the same session in it. */
  same(a: ActivityChoice, b: ActivityChoice) {
    const of = this.of(a.activity);
    return a.activity === b.activity && of?.session?.(a) === of?.session?.(b);
  }

  /** The choice would change nothing (openspec: update-chat-commands, decision 9): the activity played now in the same
   *  format, as every activity says what it plays (`played`). Its label then, as the chat says it (« Tarot à 5 »). */
  unchanged(rt: RoomRt, choice: ActivityChoice): string | null {
    const now = activityOf(rt);
    if (now.activity !== choice.activity) return null;
    const played = Object.assign({}, ...this.all().map(a => a.played?.(rt) ?? {})) as PlayedFormats;
    return sameChoice(now, choice, played) ? this.label(resolveChoice(choice, played)) : null;
  }
}
