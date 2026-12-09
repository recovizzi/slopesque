// The chat's YouTube player (openspec: fix-chat-youtube, design.md decisions 2 and 4): one for the panel at a time,
// kept outside the message (ChatVideoHost) so that it plays on while its message is not shown. Its page is the
// server's (youtube-player.ts of @slopesque/shared): its address fixed at the start (a change would load it again),
// with the master volume when the panel sets it (the sound's hook not in its frame).
import { create } from 'zustand';
import { YOUTUBE_VOLUME_PARAM, youtubePlayerPath, youtubeVolume } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { serverBase } from '../../../lib/server';
import { sitesAccess } from '../../../lib/site-access';
import { useSound } from '../../sound/store';

export interface ChatVideo {
  /** The room's key and the message's id. */
  room: string;
  msg: number;
  /** The video's title (its preview's). */
  title: string;
  /** The player's page on the server. */
  src: string;
  /** The sound's hook runs in its frame (the access to every site): the master volume is the hook's, never set here. */
  hooked: boolean;
}

interface ChatVideoStore {
  video: ChatVideo | null;
  play(video: ChatVideo): void;
  close(): void;
}

export const useChatVideo = create<ChatVideoStore>(set => ({
  video: null,
  play: video => set({ video }),
  close: () => set({ video: null }),
}));

/** The player's page of video `id` on `server`, at `volume` (null: the player's own). */
export function playerSrc(server: string, id: string, volume: number | null): string {
  const url = new URL(`${serverBase(server)}${youtubePlayerPath(id)}`);
  if (volume !== null) url.searchParams.set(YOUTUBE_VOLUME_PARAM, String(volume));
  return url.toString();
}

/** Plays the YouTube video `youtube` of message `msg` (in the room shown): any other one stops. */
export function startChatVideo(msg: number, youtube: string, title: string) {
  const { room, device } = useStore.getState();
  if (!room || !device.server) return;
  const hooked = sitesAccess.get();
  const volume = hooked ? null : youtubeVolume(useSound.getState().settings);
  useChatVideo
    .getState()
    .play({ room: room.room.key, msg, title, src: playerSrc(device.server, youtube, volume), hooked });
}
