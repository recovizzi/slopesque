// What the Salon bubble says (openspec add-personal-apps, « Bulles du salon et des applications », « Point rouge du
// Salon »): the room's activity (its icon, its name in the tooltip) and why the room needs me while I'm in an app — my
// turn at the card table, a vote of the chat waiting for me, a message mentioning me. Pure: the room's state in.
import { choiceLabel } from '@slopesque/shared';
import { ACTIVITIES } from '../../app/activities';
import type { RoomLike, RoomTitle } from '../../app/activity';
import type { IconName } from '../../design';

export type { RoomLike };

/** The room's activity's icon (the chat's before a room is open). */
export const activityIcon = (room: Pick<RoomLike, 'activity'> | null): IconName =>
  ACTIVITIES[room?.activity.activity ?? 'chat'].icon;

/** The room's activity as the tooltip says it: « Chat », « Demi-disque · Amphithéâtre », « Tarot à 4 » (an activity
 *  can say its own: the cards' table's game, with its seats when it has several numbers of them). */
export function activityLabel(room: RoomTitle): string {
  return (ACTIVITIES[room.activity.activity].label ?? (r => choiceLabel(r.activity)))(room);
}

/** Why the room needs me (null: it doesn't): my turn at the table, a vote I can still cast, a mention unread
 *  (`mentioned`: the chat's unread badge is blue — under the device's notification setting). */
export function roomCall(room: RoomLike, mentioned: boolean): string | null {
  if (ACTIVITIES[room.activity.activity].myTurn?.(room)) return 'à toi de jouer';
  const vote = room.chat.messages.some(m => {
    if (m.kind !== 'vote') return false;
    const v = m.data.vote;
    return !v.result && v.voters.includes(room.me) && !v.yesVoters.includes(room.me) && !v.noVoters.includes(room.me);
  });
  if (vote) return 'un vote t’attend';
  return mentioned ? 'on te mentionne' : null;
}

/** The Salon bubble's tooltip: « Salon · Tarot à 4 », and the reason of its dot. */
export const roomTip = (room: RoomTitle, call: string | null) =>
  `Salon · ${activityLabel(room)}${call ? ` : ${call}` : ''}`;
