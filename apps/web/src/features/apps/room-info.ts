// What the Salon bubble says (openspec add-personal-apps, « Bulles du salon et des applications », « Point rouge du
// Salon »): the room's activity (its icon, its name in the tooltip) and why the room needs me while I'm in an app — my
// turn at the card table, a vote of the chat waiting for me, a message mentioning me. Pure: the room's state in.
import {
  ACTIVITY_NAMES,
  CARD_GAME_NAMES,
  DISK_MODE_NAMES,
  type CardGameKey,
  type MessageView,
  type RoomState,
} from '@slopesque/shared';
import type { IconName } from '../../design';

type Activity = RoomState['activity']['activity'];
/** What of the room's state this reads (a RoomState is one). */
export interface RoomLike {
  me: string;
  activity: RoomState['activity'];
  cards: Pick<RoomState['cards'], 'game' | 'players' | 'seats'> &
    Partial<Record<CardGameKey, { turn?: string | null } | null>>;
  chat: { messages: readonly Pick<MessageView, 'kind' | 'data'>[] };
}

const ICON: Record<Activity, IconName> = {
  chat: 'chat',
  disk: 'halfDisk',
  wheel: 'wheel',
  cards: 'cards',
};

/** An activity's icon by its key (a sound source of an activity: features/sound/owner.ts); unknown: `play`. */
export const activityIconOf = (key: string): IconName => (key in ICON ? ICON[key as Activity] : 'play');

/** The room's activity's icon (the chat's before a room is open). */
export const activityIcon = (room: Pick<RoomLike, 'activity'> | null): IconName =>
  ICON[room?.activity.activity ?? 'chat'];

/** The room's activity as the tooltip says it: « Chat », « Demi-disque · Amphithéâtre », « Tarot à 4 ». */
export function activityLabel(room: Pick<RoomLike, 'activity' | 'cards'>): string {
  const a = room.activity;
  if (a.activity === 'disk')
    return a.mode ? `${ACTIVITY_NAMES.disk} · ${DISK_MODE_NAMES[a.mode]}` : ACTIVITY_NAMES.disk;
  if (a.activity !== 'cards') return ACTIVITY_NAMES[a.activity];
  const game = room.cards.game;
  return game === 'coinche' ? CARD_GAME_NAMES.coinche : `${CARD_GAME_NAMES[game]} à ${room.cards.players}`;
}

interface OpenVote {
  voters?: string[];
  yes?: string[];
  no?: string[];
  result?: string;
}

/** Why the room needs me (null: it doesn't): my turn at the table, a vote I can still cast, a mention unread
 *  (`mentioned`: the chat's unread badge is blue — under the device's notification setting). */
export function roomCall(room: RoomLike, mentioned: boolean): string | null {
  if (room.activity.activity === 'cards') {
    const seat = room.cards.seats.find(s => s.user === room.me)?.id,
      view = room.cards[room.cards.game];
    if (seat && view?.turn === seat) return 'à toi de jouer';
  }
  const vote = room.chat.messages.some(m => {
    const v = m.kind === 'vote' ? (m.data?.vote as OpenVote | undefined) : undefined;
    return !!v && !v.result && !!v.voters?.includes(room.me) && !v.yes?.includes(room.me) && !v.no?.includes(room.me);
  });
  if (vote) return 'un vote t’attend';
  return mentioned ? 'on te mentionne' : null;
}

/** The Salon bubble's tooltip: « Salon · Tarot à 4 », and the reason of its dot. */
export const roomTip = (room: Pick<RoomLike, 'activity' | 'cards'>, call: string | null) =>
  `Salon · ${activityLabel(room)}${call ? ` : ${call}` : ''}`;
