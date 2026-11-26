// What a room's rules say, read from the room being played (no I/O): the activity played now, its session, who
// hosts. The RoomRegistry passes them on to the activities; the core's services read them here.
import type { ActivityChoice } from '@slopesque/shared';
import { UserError } from '../errors.js';
import type { RoomRt } from './room-rt.js';

/** The activity played now: the chat (the room with no activity, the protocol's default) until one is chosen. */
export function activityOf(rt: RoomRt): ActivityChoice {
  return (rt.room.rules.activity as ActivityChoice | undefined) ?? { activity: 'chat' };
}

/** The session of the activity: a new one each time an activity is chosen. */
export function scopeOf(rt: RoomRt) {
  return `${activityOf(rt).activity}#${(rt.room.rules.scope as number | undefined) ?? 0}`;
}

/** Only the host may do this. */
export function requireHost(rt: RoomRt, me: string) {
  if (rt.room.hostId !== me) throw new UserError('Seul l\'hôte peut faire ça.');
}
