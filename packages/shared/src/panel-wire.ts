// The panel kept alive by its sound (openspec keep-panel-alive): closing the panel hides it instead of unloading it
// while a source is in the header's player, so a video goes on where it was. The words the extension's panel
// (panel-core.js), its service worker and the app share, and the rule itself (panelLife), pure: the timers injected.
// Import-free: the extension's content scripts bundle it alone (`@slopesque/shared/panel-wire`), without zod.

/** What the app says its player holds: a source that plays and is heard (`playing`: kept with no limit), only sources
 *  paused or ended (`held`: kept KEEP_ALIVE_MS), none (`none`: a close unloads, as before). */
export const PANEL_MEDIA = ['playing', 'held', 'none'] as const;
export type PanelMedia = (typeof PANEL_MEDIA)[number];
export const isPanelMedia = (v: unknown): v is PanelMedia => PANEL_MEDIA.includes(v as PanelMedia);

/** The app → its panel (window.postMessage to the parent; the panel checks the message's source: only its own frame
 *  is heard). `slp-panel-close`: the app asks to be closed (✕, Échap); `slp-panel-media`: what its player holds. */
export interface PanelCloseMessage {
  type: 'slp-panel-close';
}
export interface PanelMediaMessage {
  type: 'slp-panel-media';
  media: PanelMedia;
}
export type PanelMessage = PanelCloseMessage | PanelMediaMessage;
export const PANEL_CLOSE: PanelCloseMessage = { type: 'slp-panel-close' };
export const isPanelClose = (m: unknown): m is PanelCloseMessage =>
  typeof m === 'object' && m !== null && (m as Partial<PanelMessage>).type === 'slp-panel-close';
export const isPanelMediaMessage = (m: unknown): m is PanelMediaMessage =>
  typeof m === 'object' &&
  m !== null &&
  (m as Partial<PanelMediaMessage>).type === 'slp-panel-media' &&
  isPanelMedia((m as Partial<PanelMediaMessage>).media);

/** The device's storage shared by the app, the panel's scripts and the service worker (chrome.storage.local): the
 *  device's settings (`device`), the last message the panel showed (`seen`: the icon's badge counts from it), « Rester
 *  ouvert sur toutes les pages » (`persist`), the panel open (`open`: every page follows it), the Navigateur having
 *  asked for the access to every site (`frameSites`: kept when `persist` is turned off). */
export const STORAGE_KEYS = {
  device: 'slp-device',
  seen: 'slp-seen',
  persist: 'slp-persist',
  open: 'slp-open',
  frameSites: 'slp-frame-sites',
} as const;

/** « All the sites »: the origins of the permission asked for « Rester ouvert sur toutes les pages », the Navigateur's
 *  frame and the sound of the sites, and the pages the panel is put in. */
export const ALL_SITES = ['https://*/*', 'http://*/*'];

/** The browser's command that opens or closes the panel (manifest `commands`, shortcut Alt+Shift+S). */
export const TOGGLE_COMMAND = 'toggle-panel';

/** The panel → its app and the service worker (chrome.runtime.sendMessage: no page can write it). `panel`: the id the
 *  panel gave its frame in its address (`&panel=`), `kept`: hidden and kept alive by the sound (false: shown). */
export const PANEL_STATE = 'slp-panel-state';
export interface PanelStateMessage {
  type: typeof PANEL_STATE;
  panel: string;
  kept: boolean;
}
/** The frame's address parameter that carries the panel's id. */
export const PANEL_PARAM = 'panel';

export const isPanelState = (m: unknown): m is PanelStateMessage => {
  const o = m as Partial<PanelStateMessage> | null;
  return (
    typeof o === 'object' &&
    o !== null &&
    o.type === PANEL_STATE &&
    typeof o.panel === 'string' &&
    typeof o.kept === 'boolean'
  );
};

/** Nothing plays any more but a source is still in the player: the hidden panel is unloaded after this. */
export const KEEP_ALIVE_MS = 10 * 60_000;
/** Development builds only (the e2e): another delay, in ms, read from chrome.storage.local. */
export const DEV_KEEP_ALIVE_KEY = 'slp-dev-keep-ms';

/** `open`: shown; `kept`: hidden, kept alive by the sound; `closed`: unloaded (the end: a new open is a new panel). */
export type PanelLife = 'open' | 'kept' | 'closed';

export interface Timers {
  set(f: () => void, ms: number): unknown;
  clear(t: unknown): void;
}
const realTimers: Timers = {
  set: (f, ms) => setTimeout(f, ms),
  clear: t => clearTimeout(t as ReturnType<typeof setTimeout>),
};

/**
 * One panel's life. close(): kept while the player holds a source, else closed. Kept: `playing` keeps it with no
 * limit; `held` for `delay()` ms (counted again from its start each time it becomes `held`); `none` closes it at once.
 * open(): a kept panel is shown again. `onChange` hears each new life.
 */
export function panelLife(o: { onChange(life: PanelLife): void; delay?: () => number; timers?: Timers }) {
  const timers = o.timers ?? realTimers,
    delay = o.delay ?? (() => KEEP_ALIVE_MS);
  let life: PanelLife = 'open',
    media: PanelMedia = 'none',
    timer: unknown = null;
  const stop = () => {
    if (timer !== null) timers.clear(timer);
    timer = null;
  };
  const to = (next: PanelLife) => {
    if (next === life) return;
    life = next;
    o.onChange(next);
  };
  /** The timer, from the life and the media. */
  const settle = () => {
    if (life !== 'kept') return stop();
    if (media === 'none') {
      stop();
      to('closed');
    } else if (media === 'playing') stop();
    else if (timer === null)
      timer = timers.set(() => {
        timer = null;
        to('closed');
      }, delay());
  };
  return {
    get life() {
      return life;
    },
    get media() {
      return media;
    },
    /** What the app's player holds now. */
    setMedia(m: PanelMedia) {
      if (life === 'closed') return;
      media = m;
      settle();
    },
    close() {
      if (life !== 'open') return;
      to(media === 'none' ? 'closed' : 'kept');
      settle();
    },
    open() {
      if (life !== 'kept') return;
      stop();
      to('open');
    },
  };
}
