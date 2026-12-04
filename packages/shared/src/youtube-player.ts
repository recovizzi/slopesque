// The chat's YouTube player (openspec: fix-chat-youtube). YouTube plays only for a page that identifies itself (the
// Referer header), which an extension's page never sends (« Erreur 153 »): the player is framed by a page of the
// server (`/embed/youtube/<id>`, apps/server/src/external/youtube-page.ts), itself framed by the panel. That page and
// the panel talk by postMessage, every message marked `slp: 'yt'`: the page tells the player's state, the panel sends
// its commands (play, pause, the volume). Shared by both ends.
import { z } from 'zod';
import { masterGain, type MediaState, type SoundSettings } from './media-wire.js';

/** A YouTube video's id: 11 characters. */
export const YOUTUBE_ID = /^[\w-]{11}$/;
/** The player's page and its script on the server. */
export const youtubePlayerPath = (id: string) => `/embed/youtube/${id}`;
export const YOUTUBE_SCRIPT_PATH = '/embed/youtube.js';
/** The query parameter of the starting volume (0 to 100; absent: the player's own). */
export const YOUTUBE_VOLUME_PARAM = 'volume';
/** The mark of every message between the page and the panel. */
export const YOUTUBE_MARK = 'yt';

/** The IFrame API's states: -1 not started, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued. */
export const youtubeMessage = z.discriminatedUnion('type', [
  z.object({ slp: z.literal(YOUTUBE_MARK), type: z.literal('ready'), title: z.string().max(300) }),
  z.object({
    slp: z.literal(YOUTUBE_MARK),
    type: z.literal('state'),
    state: z.number().int().min(-1).max(5),
    muted: z.boolean(),
    volume: z.number().min(0).max(100),
  }),
]);
export type YoutubeMessage = z.infer<typeof youtubeMessage>;
export type YoutubeCommand =
  | { slp: typeof YOUTUBE_MARK; command: 'play' | 'pause' }
  | { slp: typeof YOUTUBE_MARK; volume: number };

/** The player's state as a sound source's: buffering keeps what it was doing (playing, or not yet). */
export function youtubeState(code: number, before: MediaState): MediaState {
  if (code === 1) return 'playing';
  if (code === 0) return 'ended';
  if (code === 3 && before === 'playing') return 'playing';
  return 'paused';
}

/** The player's volume (0 to 100) that gives the master volume. */
export const youtubeVolume = (s: Pick<SoundSettings, 'volume' | 'muted'>) => Math.round(masterGain(s) * 100);
