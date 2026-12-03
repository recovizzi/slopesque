// The extension's sound (openspec add-sound-player, design.md decisions 1 to 3): the words the site scripts and the
// panel share — the port's name, the events between the page's world (media-hook.js) and the isolated one
// (media-bridge.js), the commands, the bounds, the settings' key. Import-free: the extension's scripts, which run in
// every frame, bundle it alone (`@slopesque/shared/media-wire`), without zod; the panel validates with media.ts.

/** The port a frame's bridge opens to the panel of its tab (chrome.runtime.connect). */
export const MEDIA_PORT = 'slp-media';
/** The page's world → the bridge: the frame's media state, as JSON text (an object does not cross the worlds). */
export const MEDIA_STATE_EVENT = 'slp-media-state';
/** The bridge → the page's world: a command, as JSON text. */
export const MEDIA_COMMAND_EVENT = 'slp-media-command';
/** A frame the panel puts on the page names itself `slp:<owner>` (the Navigateur's: `slp:web`). */
export const FRAME_NAME_PREFIX = 'slp:';

/** A frame's media: playing (something plays), paused (stopped, can be resumed), ended (all done). */
export const MEDIA_STATES = ['playing', 'paused', 'ended'] as const;
export type MediaState = (typeof MEDIA_STATES)[number];
/** What the panel asks a frame: resume, pause, or play at `gain` (the master volume, 0 to 1). */
export const MEDIA_COMMANDS = ['play', 'pause'] as const;
export type MediaCommandName = (typeof MEDIA_COMMANDS)[number];

/** Bounds of a frame's message (a page's title can be anything). */
export const MEDIA_LIMITS = { title: 200, site: 253, name: 64, origin: 300, depth: 32 } as const;

/** The sound's settings on the device (chrome.storage.local, localStorage on a page): the master volume (0 to 100),
 *  muted (the volume kept for its return), the header's player shown. The service worker toggles `muted` (the
 *  browser's command). */
export const SOUND_KEY = 'slp-sound';
export interface SoundSettings {
  volume: number;
  muted: boolean;
  player: boolean;
}
export const DEFAULT_SOUND: SoundSettings = { volume: 100, muted: false, player: true };
/** The browser's command that mutes or unmutes Slopesque (manifest `commands`, no default key). */
export const MUTE_COMMAND = 'mute-sound';

/** A frame's state as the page's world reports it to its bridge. */
export interface HookState {
  state: MediaState;
  audible: boolean;
}

/** What a bridge reads of its place: its frame's name (a direct frame of the panel: `slp:…`, else null), how far below
 *  the panel it is (0: a direct frame), and the origin of the direct frame above it (its own at depth 0). */
export interface FrameLink {
  name: string | null;
  depth: number;
  origin: string;
}

/** The volume a muted player comes back to when it was at 0 (nothing to restore). */
export const RESTORE_VOLUME = 50;
/** The volume held to 0…100, whole. */
export const clampVolume = (v: number) => Math.round(Math.min(100, Math.max(0, Number.isFinite(v) ? v : 0)));
/** The gain the master volume gives a sound (0 to 1): perceived, (v / 100)², so that 50 sounds about half as loud; 0
 *  when muted. A site's media plays at its own volume × this gain. */
export const masterGain = (s: Pick<SoundSettings, 'volume' | 'muted'>) =>
  s.muted ? 0 : (clampVolume(s.volume) / 100) ** 2;
/** The speaker's click (and the browser's command): mutes, the volume kept for its return; unmutes (at 0: back to
 *  RESTORE_VOLUME). */
export function toggleMute(s: SoundSettings): SoundSettings {
  if (s.muted) return { ...s, muted: false, volume: s.volume > 0 ? s.volume : RESTORE_VOLUME };
  if (s.volume === 0) return { ...s, volume: RESTORE_VOLUME };
  return { ...s, muted: true };
}
/** A new volume: always unmutes (changing the volume while muted applies it at once). */
export const withVolume = (s: SoundSettings, v: number): SoundSettings => ({
  ...s,
  volume: clampVolume(v),
  muted: false,
});
/** Settings read from the device: an unknown or missing value is the default's. */
export function soundSettings(raw: unknown): SoundSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof SoundSettings, unknown>>;
  return {
    volume: typeof r.volume === 'number' ? clampVolume(r.volume) : DEFAULT_SOUND.volume,
    muted: typeof r.muted === 'boolean' ? r.muted : DEFAULT_SOUND.muted,
    player: typeof r.player === 'boolean' ? r.player : DEFAULT_SOUND.player,
  };
}
