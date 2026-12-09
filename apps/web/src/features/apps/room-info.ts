// What the Salon bubble says (openspec add-personal-apps, « Bulles du salon et des applications », « Point rouge du
// Salon »): the room's activity (its icon, its name in the tooltip) and why the room needs me while I'm in an app — my
// turn at the card table, a vote of the chat waiting for me, a message mentioning me. Pure: the room's state in.
import { cardsChoice, choiceLabel, type CardGameKey, type MessageView, type RoomState } from '@slopesque/shared';
import { ACTIVITIES } from '../../app/activities';
import type { IconName } from '../../design';
import { voteOf } from '../../lib/message-data';

/** What of the room's state this reads (a RoomState is one). */
export interface RoomLike {
  me: string;
  activity: RoomState['activity'];
  cards: Pick<RoomState['cards'], 'game' | 'playerCount' | 'seats'> &
    Partial<Record<CardGameKey, { turn?: string | null } | null>>;
  chat: { messages: readonly Pick<MessageView, 'kind' | 'data'>[] };
}

/** The room's activity's icon (the chat's before a room is open). */
export const activityIcon = (room: Pick<RoomLike, 'activity'> | null): IconName =>
  ACTIVITIES[room?.activity.activity ?? 'chat'].icon;

/** The room's activity as the tooltip says it: « Chat », « Demi-disque · Amphithéâtre », « Tarot à 4 » (the cards: the
 *  table's game, with its seats when it has several numbers of them). */
export function activityLabel(room: Pick<RoomLike, 'activity' | 'cards'>): string {
  const a = room.activity;
  return choiceLabel(a.activity === 'cards' ? cardsChoice(room.cards.game, room.cards.playerCount) : a);
}

/** Why the room needs me (null: it doesn't): my turn at the table, a vote I can still cast, a mention unread
 *  (`mentioned`: the chat's unread badge is blue — under the device's notification setting). */
export function roomCall(room: RoomLike, mentioned: boolean): string | null {
  if (room.activity.activity === 'cards') {
    const seat = room.cards.seats.find(s => s.player === room.me)?.id,
      view = room.cards[room.cards.game];
    if (seat && view?.turn === seat) return 'à toi de jouer';
  }
  const vote = room.chat.messages.some(m => {
    const v = voteOf(m);
    return (
      !!v && !v.result && v.voters.includes(room.me) && !v.yesVoters.includes(room.me) && !v.noVoters.includes(room.me)
    );
  });
  if (vote) return 'un vote t’attend';
  return mentioned ? 'on te mentionne' : null;
}

/** The Salon bubble's tooltip: « Salon · Tarot à 4 », and the reason of its dot. */
export const roomTip = (room: Pick<RoomLike, 'activity' | 'cards'>, call: string | null) =>
  `Salon · ${activityLabel(room)}${call ? ` : ${call}` : ''}`;
