// @vitest-environment happy-dom
// The chat's YouTube player (openspec: fix-chat-youtube): the server's player page at the master volume, one player
// for the panel kept outside the message — in its message's place while shown, parked otherwise, the same frame (never
// made again) — closed with its room or its message. Its sound source: source.test.tsx.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_SOUND, type MessageView, type RoomState } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { useSound } from '../../sound/store';
import { ChatVideoHost } from './ChatVideoHost';
import { placeRef, videoBlock } from './dock';
import { playerSrc, startChatVideo, useChatVideo } from './store';
import { roomState } from '../../../testing/room';

const SERVER = 'https://slopesque.test',
  ID = 'dQw4w9WgXcQ';
const message = (id: number): MessageView => ({
  id,
  from: 'lea',
  kind: 'text',
  text: `https://youtu.be/${ID}`,
  at: 0,
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
});
type ChatRoom = Pick<RoomState, 'room' | 'chat'>;
function seed(key = 'ABCD-EFGH', ids = [7, 8]) {
  const room: ChatRoom = {
    room: { key, name: 'Salon', createdAt: 0 },
    chat: { messages: ids.map(message), hasMore: false, start: 'begin', since: null },
  };
  useStore.setState({ room: roomState(room), device: { ...useStore.getState().device, server: `${SERVER}/` } });
}
const S = () => useSound.getState();

beforeEach(() => seed());
afterEach(() => {
  cleanup();
  useChatVideo.setState({ video: null });
  for (const s of S().sources) S().unregister(s.id);
  useSound.setState({ settings: DEFAULT_SOUND });
  useStore.setState({ room: null });
});

describe('the player page', () => {
  test("the server's page of the video, at the volume the panel sets", () => {
    expect(playerSrc(`${SERVER}/`, ID, 25)).toBe(`${SERVER}/embed/youtube/${ID}?volume=25`);
    expect(playerSrc(`${SERVER}/sub`, ID, null)).toBe(`${SERVER}/sub/embed/youtube/${ID}`);
  });
  test('started from a message: the room shown, the master volume (perceived) in its address', () => {
    useSound.setState({ settings: { ...DEFAULT_SOUND, volume: 50 } });
    startChatVideo(7, ID, 'Une vidéo');
    expect(useChatVideo.getState().video).toEqual({
      room: 'ABCD-EFGH',
      msg: 7,
      title: 'Une vidéo',
      src: `${SERVER}/embed/youtube/${ID}?volume=25`,
      hooked: false,
    });
  });
});

describe('one player, kept outside the message', () => {
  const frame = () => document.querySelector('iframe.chat-video-frame');
  /** The panel: the message's place shown or not, the host always at the same spot (never mounted again). */
  const Panel = ({ shown }: { shown: boolean }) => (
    <>
      {shown && <div className="lp-player" ref={placeRef} />}
      <ChatVideoHost />
    </>
  );

  test('parked, then in its place while shown, back in the park after: the same frame', () => {
    startChatVideo(7, ID, 'Une vidéo');
    const { rerender } = render(<Panel shown={false} />);
    const park = document.querySelector('.chat-video-park')!;
    const first = frame();
    expect(first?.getAttribute('src')).toBe(`${SERVER}/embed/youtube/${ID}?volume=100`);
    expect(videoBlock().parentElement).toBe(park);
    rerender(<Panel shown />);
    expect(videoBlock().parentElement?.className).toBe('lp-player');
    expect(frame()).toBe(first);
    rerender(<Panel shown={false} />); // the message's place gone (drawer closed, another tab)
    expect(videoBlock().parentElement).toBe(park);
    expect(frame()).toBe(first);
  });
  test('another video: a new frame; its message gone or another room: closed', () => {
    startChatVideo(7, ID, 'Une vidéo');
    render(<ChatVideoHost />);
    const first = frame();
    act(() => startChatVideo(8, ID, 'Une autre'));
    expect(frame()).not.toBe(first);
    expect(frame()?.getAttribute('title')).toBe('Une autre');
    act(() => seed('ABCD-EFGH', [7]));
    expect(useChatVideo.getState().video).toBeNull();
    expect(frame()).toBeNull();
    act(() => startChatVideo(7, ID, 'Une vidéo'));
    expect(frame()).not.toBeNull();
    act(() => seed('WXYZ-WXYZ', [7]));
    expect(useChatVideo.getState().video).toBeNull();
  });
});
