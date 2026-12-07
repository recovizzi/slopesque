// The room's activities' icons (the chat's, the Demi-disque's, the Roulette's, the cards'): read by the Salon bubble
// (apps/room-info.ts) and by the sound's source owners (sound/owner.ts), which know no app.
import type { RoomState } from '@slopesque/shared';
import type { IconName } from '../../design';

export type Activity = RoomState['activity']['activity'];

export const ACTIVITY_ICONS: Record<Activity, IconName> = {
  chat: 'chat',
  disk: 'halfDisk',
  wheel: 'wheel',
  cards: 'cards',
};

/** An activity's icon by its key (a sound source of an activity); unknown: `play`. */
export const activityIconOf = (key: string): IconName =>
  key in ACTIVITY_ICONS ? ACTIVITY_ICONS[key as Activity] : 'play';
