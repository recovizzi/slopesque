// The contract of an activity on the web (openspec refactor-web-registries), the interface's half of the server's
// `Activity` (apps/server/src/rooms/activity.ts): what the shell — the stage, the left drawer, the body's classes,
// Partie (the « Activité » list, the host's settings, what the others read) —, the /activity window and command and the
// Salon bubble ask of each activity. Its folder exports its entry (`features/<activité>/activity.tsx`, typed
// `ActivityDef<'<activité>'>`), and one line of app/activities.ts lists it: the shell names no activity but the chat,
// the room's default (scripts/registry-boundaries.mjs). Its name is the protocol's (ACTIVITY_NAMES). An entry reads no
// other module's export when it is loaded (its stage reaches the registry through the chat: an import cycle).
import type { ComponentType, ReactNode } from 'react';
import type { ActivityChoice, CardGameKey, MessageKindData, RoomState } from '@slopesque/shared';
import type { IconName } from '../design';

export type ActivityKey = ActivityChoice['activity'];

/** What of the room's state the Salon bubble reads (a RoomState is one): the activity's label and its turn. */
export interface RoomLike {
  me: string;
  activity: RoomState['activity'];
  cards: Pick<RoomState['cards'], 'game' | 'playerCount' | 'seats'> &
    Partial<Record<CardGameKey, { turn?: string | null } | null>>;
  chat: { messages: readonly MessageKindData[] };
}

/** A setting as the players who aren't the host read it (Partie): its name, what it is (and does), the host's choice. */
export type InfoRow = [label: string, help: string, value: ReactNode];

/** What the tooltip's label reads of the room. */
export type RoomTitle = Pick<RoomLike, 'activity' | 'cards'>;

/** One of an activity's formats (the Demi-disque's modes, the card games), as the /activity window and command offer
 *  it. */
export interface ActivityFormat {
  /** Its name (the protocol's) and the window's line. */
  label: string;
  help: string;
  choice: ActivityChoice;
  /** A card game's numbers of players (several: chosen with it). */
  seats?: readonly number[];
  /** /activity: its code and the names typed (normalised: no accents, lower case). */
  code: string;
  names: string[];
  /** /activity: its place among the suggestions, when it differs from the window's (the lowest first). */
  rank?: number;
  /** Announced, not playable yet. */
  soon?: boolean;
}

export interface ActivityDef<K extends ActivityKey> {
  key: K;
  /** Announced and prepared, not playable yet (« Bientôt »): in the « Activité » list and the /activity window, marked
   *  « bientôt » and not choosable; /activity says so instead of choosing it. */
  soon?: boolean;
  /** Its icon (the Salon bubble, a sound it plays). */
  icon: IconName;
  /** The /activity window: its picture (80 × 52, in the window's palette: the `--act-*` properties of
   *  activity-picker.css), its line, and what its formats' list says above them (none: « Choisis le format »). */
  window: { art: ReactNode; help: string; formats?: string };
  /** /activity: its code and the names typed (normalised). */
  command: { code: string; names: string[] };
  /** Its formats, in their order (none: the activity alone is its choice). */
  formats?: ActivityFormat[];
  /** It chosen without a format (the « Activité » list), in the room's format: the Demi-disque its mode, the cards the
   *  table's game. */
  alone: (room: RoomState) => ActivityChoice;
  /** Its name in the Salon bubble's tooltip (« Tarot à 4 »), when it is not the choice's own (`choiceLabel`). */
  label?: (room: RoomTitle) => string;
  /** Whether it is my turn (the Salon bubble's dot « à toi de jouer »): none, never. */
  myTurn?: (room: RoomLike) => boolean;
  /** Its stage (null: the chat, the room's default, which the shell shows itself: the page, or the left drawer). Kept
   *  mounted, hidden, while a personal app is shown. */
  Stage: ComponentType | null;
  /** Partie: what it is, its settings' heading, the host's settings, the others' lines and what follows them. Played in
   *  `rounds` (with points): a setting changed during one applies at its end, which Partie says. */
  partie: {
    help: string;
    title: string;
    Settings: ComponentType;
    rows: (room: RoomState) => InfoRow[];
    Info?: ComponentType;
    rounds?: boolean;
  };
}

/** Every activity's entry, by key (app/activities.ts). */
export type Activities = { [K in ActivityKey]: ActivityDef<K> };
/** Any activity's entry. */
export type AnyActivity = Activities[ActivityKey];
