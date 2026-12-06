// The personal apps (openspec add-personal-apps, « Registre des applications »): the same for every player. Each one
// says its name, its icon, its colour (a hue, drawn as a player's colour), whether it can be opened yet, where its memory lives (useAppMemory: shared by the rooms, or per room for an app with server
// data), what closing it loses, whether it fills its pane (a framed site, the Stickers et emoji app: no padding, it scrolls itself), and its entry point — a dynamic import(): its own chunk, loaded on its first opening.
// It may add its housekeeping (a small chunk of its own, run when the apps load, the app open or not: housekeep.ts)
// and the panel's width under which showing it folds the left drawer, the chat (fold.ts) (openspec add-draw-app).
// A new app: one entry here, its folder in features/.
import type { ComponentType } from 'react';
import { hueColor } from '@slopesque/engines';
import type { IconName } from '../../design';
import { trySoon } from '../../lib/app-memory';

/** An app's entry point, as React.lazy takes it. */
export type AppModule = Promise<{ default: ComponentType }>;

export interface AppDef {
  id: string;
  name: string;
  icon: IconName;
  /** Its colour's hue (hueColor: the players' formula). */
  hue: number;
  /** `soon`: shown in the launcher, « Bientôt », never opened. */
  status: 'ready' | 'soon';
  /** `device`: one memory for every room; `room`: one per room (an app with server data). */
  memory: 'device' | 'room';
  /** What closing it loses (the confirmation says it). */
  lost: string;
  /** `fill`: it takes its whole pane and scrolls itself (the Navigateur's framed site); else centred in a ScrollArea. */
  layout?: 'fill';
  load: () => AppModule;
  /** Its housekeeping, run when the apps load (the panel opens, the account or the server changes), open or not:
   *  a dynamic import() of a small module, never its main chunk. Its failure is silent (logged), tried again next time. */
  housekeep?: () => Promise<void>;
  /** Shown in a panel narrower than this (px), it folds the left drawer (the chat) — not again for it once reopened
   *  while it is shown, until it closes. */
  foldChatBelow?: number;
}

const soon = () => import('./SoonApp').then(m => ({ default: m.SoonApp }));
const LOST = 'Ce qu’elle garde sera perdu.';

export const APPS: readonly AppDef[] = [
  {
    id: 'poll',
    name: 'Sondage',
    icon: 'vote',
    hue: 236,
    status: 'ready',
    memory: 'device',
    lost: 'Ton brouillon de sondage sera perdu ; les sondages déjà envoyés restent dans le chat.',
    load: () => import('../poll/PollApp').then(m => ({ default: m.PollApp })),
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
    load: () => import('../browser/BrowserApp').then(m => ({ default: m.BrowserApp })),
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
    load: () => import('../richtext/app/RichTextApp').then(m => ({ default: m.RichTextApp })),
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
    load: () => import('../draw/app/DrawApp').then(m => ({ default: m.DrawApp })),
    housekeep: () => import('../draw/app/storage/housekeep').then(m => m.housekeep().then(() => undefined)),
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
    load: () => import('../decks/DecksApp').then(m => ({ default: m.DecksApp })),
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
    load: () => import('../stickers/StickersApp').then(m => ({ default: m.StickersApp })),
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
    load: () => import('../proposals/ProposalsApp').then(m => ({ default: m.ProposalsApp })),
  },
  { id: 'esn', name: 'Mon ESN', icon: 'building', hue: 178, status: 'soon', memory: 'room', lost: LOST, load: soon },
  { id: 'lyrics', name: 'Paroles', icon: 'music', hue: 280, status: 'soon', memory: 'room', lost: LOST, load: soon },
];

const BY_ID = new Map(APPS.map(a => [a.id, a]));
export const appOf = (id: string) => BY_ID.get(id);

/** Whether `id` can be opened: a ready app (or, in the development build when the device says so, a « Bientôt » one,
 *  as an empty shell: lib/app-memory.ts trySoon). */
export const openable = (id: string) => {
  const a = BY_ID.get(id);
  return !!a && (a.status === 'ready' || trySoon());
};

/** The app's colour. */
export const appColor = (a: AppDef) => hueColor(a.hue);
/** Its bubble's label. */
