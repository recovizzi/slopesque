// What a room keeps in its `rules` column (jsonb: no migration when a key is added). The core's keys are here; a module
// adds its own by augmenting this interface (`declare module '…/rooms/saved-rules.js' { interface RoomRules { … } }`),
// as it adds its slot to `RoomSlots`: a key mistyped or a value of another shape is then the compiler's to see.
import type { ActivityChoice } from '@slopesque/shared';

export interface RoomRules {
  /** The activity chosen (absent: the chat). */
  activity?: ActivityChoice;
  /** The session's number, raised each time an activity is chosen (absent: 0). */
  scope?: number;
  /** The games that were running, by kind (`RoomRegistry.setLive`): lost when the server restarts. */
  live?: Record<string, string>;
}
