// The contract of an activity (openspec: refactor-architecture, design decisions 1 and 12): what the room's core asks
// of each one — its name in words, whether a format can be chosen, its state when a room is loaded, its part of the
// full state, what a change of activity cancels or continues, what a restart lost. The rest (its intents, its rules)
// stays in its own module, which depends on the RoomRegistry, never on the RoomHub. The core names no activity: it
// knows them only through this contract, listed by Nest's discovery (Activities).
import { DiscoveryService } from '@nestjs/core';
import type { ActivityChoice, PlayedFormats, RoomState } from '@slopesque/shared';
import type { RoomRt } from './room-rt.js';

/** Marks an Activity provider: Nest's discovery lists it (rooms/activities.service.ts) once its module is imported
 *  (activities/activities.module.ts). */
export const RoomActivity = DiscoveryService.createDecorator<void>();

export interface Activity {
  /** The activity it plays (an ActivityChoice's `activity`). */
  readonly key: ActivityChoice['activity'];
  /** The activity and its format in words, as the chat says it (« Demi-disque · Amphithéâtre », « Tarot à 5 »). */
  label(choice: ActivityChoice): string;
  /** Whether this format can be chosen now (default: yes); the activity itself must be in READY_ACTIVITIES. */
  ready?(choice: ActivityChoice): boolean;
  /** Why this choice can't be made now (a setting would drop a player: openspec fix-seating-order), or null; asked
   *  before the host's switch or a vote. */
  refuse?(rt: RoomRt, choice: ActivityChoice): string | null;
  /** Its part of what the room plays now beyond the activity (sameChoice: a choice that would change nothing is
   *  refused): the card table's seats for each game, the Demi-disque's mode. */
  played?(rt: RoomRt): Partial<PlayedFormats>;
  /** Its session within the activity (default: one): two choices of it whose sessions differ are a change of activity
   *  (its round cancelled). E.g. the card game. */
  session?(choice: ActivityChoice): string;
  /** Its slot in a room that starts being played (its first player since the server started), from the saved rules. */
  init?(rt: RoomRt): void;
  /** Right after every activity's init: what it takes back from the database (the card table seats its players again, and may save a look choice that no longer
   *  holds), and what the
   *  restart lost if a round was running (« le tour du Demi-disque »: said once, in the chat and in a window), else
   *  null. */
  restore?(rt: RoomRt): Promise<string | null>;
  /** Its lost round written down, once every activity is restored: every activity reads what the restart left before
   *  any writes (RoomLoader, which then clears the room's live games). */
  forget?(rt: RoomRt): Promise<void>;
  /** Its part of the room's full state (RoomState), as this player may see it. */
  view(rt: RoomRt, me: string): Partial<RoomState>;
  /** The room switches to `to` (another activity, or another card game): its running round is cancelled (what is
   *  lost, said in the chat; null: nothing lost, or it goes on elsewhere). */
  cancel?(rt: RoomRt, to: ActivityChoice): Promise<string | null>;
  /** The room switches to `to` (whichever activity it is), before it is saved and said: e.g. the Demi-disque's mode. */
  choose?(rt: RoomRt, to: ActivityChoice): Promise<void>;
  /** Once the switch is said (the « activity » event sent): e.g. the card table shown. */
  chosen?(rt: RoomRt, to: ActivityChoice): Promise<void>;
  /** « Réinitialiser la partie » while it is played: its ranking is back to zero, its own round starts again. */
  reset?(rt: RoomRt): Promise<void>;
  /** A player is away (his last connection gone, after the grace): e.g. the card table drops him from its waiting
   *  list; a seated card player keeps his seat until /kick. */
  left?(rt: RoomRt, id: string): Promise<void>;
  /** Who takes part in it now (openspec: add-mentions, decision 7), frozen for a message's « @activity »: e.g. the
   *  card table's seated players. None: the members present (RoomRegistry.connected), as the chat and every
   *  community activity. */
  participants?(rt: RoomRt): readonly string[];
}
