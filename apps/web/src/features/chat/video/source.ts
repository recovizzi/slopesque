// The chat's YouTube player as a sound source (openspec: fix-chat-youtube, sound « Lecteur YouTube du chat »; design.md
// decisions 3 and 5): its page's messages (checked: its frame, the server's origin, youtubeMessage) make the source
// « Chat · YouTube »; play and pause go back to the page; without the sound's hook in its frame, the master volume is
// sent to the player (at once in its address, then at each change). The source leaves with the player. A player not
// playing for 10 min (paused, ended, never started) closes by itself (« Fermée seule après 10 min sans lecture »).
import { useEffect, type RefObject } from 'react';
import { youtubeMessage, youtubeState, youtubeVolume, type MediaState, type YoutubeCommand } from '@slopesque/shared';
import { ownerLook } from '../../sound/owner';
import { useSound, type SourceOwner } from '../../sound/store';
import { useChatVideo, type ChatVideo } from './store';

export const CHAT_OWNER: SourceOwner = { kind: 'activity', id: 'chat' };
/** How long the player stays open without playing before it closes by itself. */
export const IDLE_CLOSE_MS = 10 * 60_000;
export const sourceId = (v: Pick<ChatVideo, 'room' | 'msg'>) => `chat:${v.room}:${v.msg}`;

/** What the source says from a state message of the page. */
export function sourceFields(
  m: { state: number; muted: boolean; volume: number },
  before: MediaState,
  video: Pick<ChatVideo, 'title' | 'hooked'>,
  masterVolume: number,
) {
  const state = youtubeState(m.state, before);
  // `audible` is the page's level: a player at 0 only because the master volume is 0 still plays aloud
  const heard = m.volume > 0 || (!video.hooked && masterVolume === 0);
  return {
    title: video.title,
    detail: `${ownerLook(CHAT_OWNER).name} · YouTube`,
    state,
    audible: state === 'playing' && !m.muted && heard,
  };
}

/** What the source uses of its frame (an iframe): the window its page lives in. */
export interface PlayerFrame {
  readonly contentWindow: Pick<Window, 'postMessage'> | null;
}

/** While `video` plays in `frame`: its source. */
export function useVideoSource(video: ChatVideo | null, frame: RefObject<PlayerFrame | null>) {
  useEffect(() => {
    if (!video) return;
    const origin = new URL(video.src).origin,
      id = sourceId(video),
      sound = useSound.getState;
    const post = (c: YoutubeCommand) => frame.current?.contentWindow?.postMessage(c, origin);
    let state: MediaState = 'paused',
      registered = false,
      idle: ReturnType<typeof setTimeout> | undefined;
    // not playing (from the start, until the page says it plays): closed after IDLE_CLOSE_MS
    const watchIdle = () => {
      clearTimeout(idle);
      idle = state === 'playing' ? undefined : setTimeout(() => useChatVideo.getState().close(), IDLE_CLOSE_MS);
    };
    watchIdle();
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow || e.origin !== origin) return;
      const m = youtubeMessage.safeParse(e.data);
      if (!m.success || m.data.type !== 'slp-youtube-state') return;
      const fields = sourceFields(m.data, state, video, youtubeVolume(sound().settings));
      const wasPlaying = state === 'playing';
      state = fields.state;
      if (wasPlaying !== (state === 'playing')) watchIdle();
      if (registered) return sound().updateSource(id, fields);
      registered = true;
      sound().registerSource({
        id,
        owner: CHAT_OWNER,
        ...fields,
        play: () => post({ type: 'slp-youtube-command', command: 'play' }),
        pause: () => post({ type: 'slp-youtube-command', command: 'pause' }),
      });
    };
    addEventListener('message', onMessage);
    const unfollow = video.hooked
      ? () => undefined
      : useSound.subscribe((s, p) => {
          const v = youtubeVolume(s.settings);
          if (v !== youtubeVolume(p.settings)) post({ type: 'slp-youtube-volume', volume: v });
        });
    return () => {
      clearTimeout(idle);
      removeEventListener('message', onMessage);
      unfollow();
      if (registered) sound().unregister(id);
    };
  }, [video, frame]);
}
