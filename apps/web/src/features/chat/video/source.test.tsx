// @vitest-environment happy-dom
// The chat's YouTube player as a sound source « Chat · YouTube » (openspec: fix-chat-youtube, sound « Lecteur YouTube
// du chat »): fed by the page's messages from its frame and the server's origin only, driving the page back (play,
// pause, the master volume unless the sound's hook runs in its frame), gone with the player.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SOUND } from '@slopesque/shared';
import { useSound } from '../../sound/store';
import { sourceFields, useVideoSource, type PlayerFrame } from './source';
import type { ChatVideo } from './store';

const SERVER = 'https://slopesque.test',
  ID = 'dQw4w9WgXcQ';
const S = () => useSound.getState();
afterEach(() => {
  cleanup();
  for (const s of S().sources) S().unregister(s.id);
  useSound.setState({ settings: DEFAULT_SOUND });
});

describe('the sound source « Chat · YouTube »', () => {
  const video: ChatVideo = {
    room: 'R',
    msg: 7,
    title: 'Une vidéo',
    src: `${SERVER}/embed/youtube/${ID}`,
    hooked: false,
  };

  test("the page's state: playing, paused, ended; heard unless muted in the player", () => {
    const at = (state: number, muted = false, volume = 100) => ({ state, muted, volume });
    expect(sourceFields(at(1), 'paused', video, 100)).toEqual({
      title: 'Une vidéo',
      detail: 'Chat · YouTube',
      state: 'playing',
      audible: true,
    });
    expect(sourceFields(at(1, true), 'paused', video, 100).audible).toBe(false);
    expect(sourceFields(at(2), 'playing', video, 100)).toMatchObject({ state: 'paused', audible: false });
    expect(sourceFields(at(0), 'playing', video, 100).state).toBe('ended');
    // at 0 because the master volume is 0: still heard at the page's level; at 0 on its own (or with the hook): not
    expect(sourceFields(at(1, false, 0), 'paused', video, 0).audible).toBe(true);
    expect(sourceFields(at(1, false, 0), 'paused', video, 50).audible).toBe(false);
    expect(sourceFields(at(1, false, 0), 'paused', { ...video, hooked: true }, 0).audible).toBe(false);
  });

  /** The page's window (its frame's contentWindow), what the panel posts to it. */
  const page = () => ({ postMessage: vi.fn() });
  function Probe({ v, frame }: { v: ChatVideo; frame: PlayerFrame }) {
    useVideoSource(v, { current: frame });
    return null;
  }
  /** A message to the panel from `source`. */
  const say = (source: unknown, data: unknown, origin = SERVER) =>
    act(() => {
      const e = new MessageEvent('message', { data, origin });
      Object.defineProperty(e, 'source', { value: source });
      window.dispatchEvent(e);
    });

  test('made by the messages of its frame only; drives the page; leaves with the player', () => {
    const win = page(),
      post = win.postMessage;
    const { unmount } = render(<Probe v={video} frame={{ contentWindow: win }} />);
    const playing = { slp: 'yt', type: 'state', state: 1, muted: false, volume: 100 };
    say(page(), playing); // another frame
    say(win, playing, 'https://evil.test'); // another origin
    say(win, { ...playing, state: 'playing' }); // not the page's form
    expect(S().sources).toEqual([]);
    say(win, playing);
    expect(S().sources).toMatchObject([
      { id: 'chat:R:7', owner: { kind: 'activity', id: 'chat' }, title: 'Une vidéo', detail: 'Chat · YouTube' },
    ]);
    expect(S().sources[0]).toMatchObject({ state: 'playing', audible: true });
    act(() => S().pauseAll());
    expect(post).toHaveBeenLastCalledWith({ slp: 'yt', command: 'pause' }, SERVER);
    say(win, { ...playing, state: 2 });
    expect(S().sources[0]?.state).toBe('paused');
    act(() => S().resume());
    expect(post).toHaveBeenLastCalledWith({ slp: 'yt', command: 'play' }, SERVER);
    act(() => S().setVolume(50));
    expect(post).toHaveBeenLastCalledWith({ slp: 'yt', volume: 25 }, SERVER);
    act(() => S().toggleMute());
    expect(post).toHaveBeenLastCalledWith({ slp: 'yt', volume: 0 }, SERVER);
    unmount();
    expect(S().sources).toEqual([]);
  });
  test("with the sound's hook in its frame, the master volume is never sent (it would apply twice)", () => {
    const win = page();
    render(<Probe v={{ ...video, hooked: true }} frame={{ contentWindow: win }} />);
    const post = win.postMessage;
    act(() => S().setVolume(30));
    expect(post).not.toHaveBeenCalled();
  });
});
