// The activities' registry: each activity's entry (its folder's activity.tsx, the contract of activity.ts), one line
// each, in the order of the /activity window. A new activity: its folder (and its domain of the protocol, its module
// on the server), and its line here. The shell reads its activities from here only.
import type { Activities, ActivityKey, AnyActivity } from './activity';
import type { IconName } from '../design';
import { CARDS_ACTIVITY } from '../features/cards/activity';
import { CHAT_ACTIVITY } from '../features/chat/activity';
import { DISK_ACTIVITY } from '../features/disk/activity';
import { WHEEL_ACTIVITY } from '../features/wheel/activity';

export const ACTIVITIES: Activities = {
  disk: DISK_ACTIVITY,
  wheel: WHEEL_ACTIVITY,
  chat: CHAT_ACTIVITY,
  cards: CARDS_ACTIVITY,
};

/** Every activity's entry, in the order of the /activity window. */
export const ACTIVITY_LIST: readonly AnyActivity[] = Object.values(ACTIVITIES);

/** An activity's icon by its key (a sound source of an activity); not an activity: `play`. */
export const activityIconOf = (key: string): IconName => ACTIVITY_LIST.find(a => a.key === key)?.icon ?? 'play';

/** The activity `k`'s entry. */
export const activityOf = (k: ActivityKey): AnyActivity => ACTIVITIES[k];
