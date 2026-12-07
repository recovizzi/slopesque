// What stays on this device only (openspec: player-account, Sauvegarde liée au code): the user code, the server's
// address, the theme, the glass's tone of Dessin's interface and its layers panel folded (openspec add-draw-motion),
// the notifications (openspec
// add-unread-badge), the recent reactions, the room open.
// chrome.storage.local in the extension (the service worker reads it too), localStorage on a page.
import { gifRefOf, STORAGE_KEYS, type GifRef } from '@slopesque/shared';
import { notifyMode, type NotifyMode } from './unread';

/** The tone of the glass an interface wears (design/ `GlassTone`): dark or frost. */
export type GlassMode = 'dark' | 'frost';
/** A stored value as a tone: dark unless it is `frost`. */
export const glassMode = (v: unknown): GlassMode => (v === 'frost' ? 'frost' : 'dark');

export interface Device {
  code: string; // '' before the first launch is done
  server: string;
  theme: 'auto' | 'light' | 'dark';
  glass: GlassMode; // the tone of Dessin's glass: dark (the default) or frost
  layersFolded: boolean; // Dessin's layers panel folded on its title (« Calques 7/10 »)
  notify: NotifyMode; // the chat's unread badges: off, mentions only, all but only mentions in a game, all
  roomKey: string; // the room open last
  recent: string[]; // my last reactions
  gifRecent: GifRef[]; // the GIFs I sent last (50 at most)
  classicCards: boolean; // « Toujours voir les cartes Classique »: the hosts' chosen looks ignored (add-decks-app)
}

/** The server proposed at the first launch: the release's (VITE_SERVER_URL, the repository's variable PUBLIC_URL), else a local one. */
export const DEFAULT_SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined) || 'http://localhost:23100';
const DEFAULTS: Device = {
  code: '',
  server: DEFAULT_SERVER,
  theme: 'auto',
  glass: 'dark',
  layersFolded: false,
  notify: 'all',
  roomKey: '',
  recent: [],
  gifRecent: [],
  classicCards: false,
};
const KEY = STORAGE_KEYS.device;
const ext = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;

export async function loadDevice(): Promise<Device> {
  try {
    const raw = ext()
      ? (await chrome.storage.local.get({ [KEY]: null }))[KEY]
      : JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const d: Device = { ...DEFAULTS, ...(raw ?? {}) };
    // an unknown or old value: the default; a GIF kept before it had its `original`: null
    return {
      ...d,
      glass: glassMode(d.glass),
      layersFolded: d.layersFolded === true,
      notify: notifyMode(d.notify),
      gifRecent: d.gifRecent.map(gifRefOf),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export async function saveDevice(d: Device) {
  try {
    if (ext()) await chrome.storage.local.set({ [KEY]: d });
    else localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* private mode, quota: kept in memory */
  }
}
