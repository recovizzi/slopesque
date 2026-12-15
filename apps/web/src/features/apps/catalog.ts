// The catalogue of the personal apps (openspec add-personal-apps, « Registre des applications »): the same for every
// player, plain data — no import() of an app, so a feature that only needs an app's name, icon or colour does not
// depend on the others. Each app says its name, its icon, its colour (a hue, drawn as a player's colour), whether it
// can be opened yet, where its memory lives (appSlot: shared by the rooms, or per room for an app with server data),
// what closing it loses, and whether it fills its pane (a framed site, the Stickers et emoji app: no padding, it
// scrolls itself) and the panel's width under which showing it folds the left drawer, the chat (fold.ts, openspec
// add-draw-app). Its entry point and housekeeping are registry.ts's. A new app: one entry here, one there, its folder
// in features/.
import { hueColor } from '@slopesque/engines';
import type { IconName } from '../../design';
import { trySoon } from '../../lib/app-memory';

interface AppInfo {
  id: string;
  name: string;
  icon: IconName;
  /** Its colour's hue (hueColor: the players' formula). */
  hue: number;
  /** `soon`: an app announced and prepared before it exists: it answers its command and stands in the menus that list
   *  apps, marked « Bientôt », but is never opened (except in a development build that asks for it: trySoon). */
  status: 'ready' | 'soon';
  /** `device`: one memory for every room; `room`: one per room (an app with server data). */
  memory: 'device' | 'room';
  /** What closing it loses (the confirmation says it). */
  lost: string;
  /** `fill`: it takes its whole pane and scrolls itself (the Navigateur's framed site); else centred in a ScrollArea. */
  layout?: 'fill';
  /** Shown in a panel narrower than this (px), it folds the left drawer (the chat) — not again for it once reopened
   *  while it is shown, until it closes. */
  foldChatBelow?: number;
}

const LOST = 'Ce qu’elle garde sera perdu.';

const DEFS = [
  {
    id: 'poll',
    name: 'Sondage',
    icon: 'vote',
    hue: 236,
    status: 'ready',
    memory: 'device',
    lost: 'Ton brouillon de sondage sera perdu ; les sondages déjà envoyés restent dans le chat.',
  },
  {
    id: 'web',
    name: 'Navigateur',
    icon: 'globe',
    hue: 200,
    status: 'ready',
    memory: 'device',
    lost: 'La dernière adresse sera perdue ; tes signets sont gardés.',
    layout: 'fill',
  },
  {
    id: 'text',
    name: 'Texte riche',
    icon: 'richText',
    hue: 28,
    status: 'ready',
    memory: 'device',
    lost: 'Ton brouillon sera perdu ; les documents déjà envoyés restent dans le chat.',
    layout: 'fill',
  },
  {
    id: 'draw',
    name: 'Dessin',
    icon: 'palette',
    hue: 330,
    status: 'ready',
    memory: 'device',
    lost: 'Rien n’est perdu : tes projets restent sur cet appareil 30 jours après leur dernière ouverture.',
    layout: 'fill',
    foldChatBelow: 900,
  },
  {
    id: 'decks',
    name: 'Paquets de cartes',
    icon: 'cards',
    hue: 150,
    status: 'ready',
    memory: 'device',
    lost: 'Rien n’est perdu : tes créations sont gardées avec ton compte.',
    layout: 'fill',
  },
  {
    id: 'stickers',
    name: 'Stickers et emoji',
    icon: 'smile',
    hue: 44,
    status: 'ready',
    memory: 'room',
    lost: 'Rien n’est perdu : les stickers et les emoji restent au salon.',
    layout: 'fill',
  },
  {
    id: 'proposals',
    name: 'Propositions',
    icon: 'bulb',
    hue: 48,
    status: 'ready',
    memory: 'room',
    lost: 'Ton brouillon de proposition sera perdu ; les propositions publiées restent au salon.',
    layout: 'fill',
  },
  {
    id: 'book',
    name: 'Ma Petite Histoire',
    icon: 'book',
    hue: 258,
    status: 'ready',
    memory: 'device',
    lost: 'Rien n’est perdu : tes livres restent sur cet appareil.',
    layout: 'fill',
    foldChatBelow: 1400,
  },
  { id: 'esn', name: 'Mon ESN', icon: 'building', hue: 178, status: 'soon', memory: 'room', lost: LOST },
  { id: 'lyrics', name: 'Paroles', icon: 'music', hue: 280, status: 'soon', memory: 'room', lost: LOST },
] as const satisfies readonly AppInfo[];

/** An app's id. */
export type AppId = (typeof DEFS)[number]['id'];
export interface AppDef extends AppInfo {
  id: AppId;
}

export const APPS: readonly AppDef[] = DEFS;

const BY_ID = new Map<string, AppDef>(APPS.map(a => [a.id, a]));
/** An app of the catalogue. */
export const appOf = (id: AppId): AppDef => BY_ID.get(id)!;
/** An app by an id that came from outside (the device's memory, a frame's name, a typed name): none when unknown. */
export const findApp = (id: string): AppDef | undefined => BY_ID.get(id);

/** Whether `id` can be opened: a ready app (or, in the development build when the device says so, a « Bientôt » one,
 *  as an empty shell: lib/app-memory.ts trySoon). */
export const openable = (id: string): id is AppId => {
  const a = BY_ID.get(id);
  return !!a && (a.status === 'ready' || trySoon());
};

/** The app's colour. */
export const appColor = (a: AppDef) => hueColor(a.hue);
