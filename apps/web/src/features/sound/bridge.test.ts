// @vitest-environment happy-dom
// The sites' frames in the panel (openspec add-sound-player, « Son des sites du Navigateur »; design.md decision 3):
// only the ports of the panel's tab; each message validated; a named frame (`slp:web`) is the Navigateur's, a nested
// one is linked by the frame tree, else by the origin of its direct frame; the commands and the master gain sent back;
// a frame gone, or with nothing left to play or resume, its source gone at once.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SOUND, MEDIA_PORT } from '@slopesque/shared';
import { createBridge, type BridgePort } from './bridge';
import { useSound } from './store';

function port(tab: number, frameId: number, documentId = `doc-${frameId}`) {
  const listen = { message: [] as ((m: unknown) => void)[], gone: [] as (() => void)[] };
  const p = {
    name: MEDIA_PORT,
    sender: { tab: { id: tab }, frameId, documentId },
    sent: [] as unknown[],
    postMessage: (m: unknown) => p.sent.push(m),
    disconnect: vi.fn(),
    onMessage: { addListener: (f: (m: unknown) => void) => listen.message.push(f) },
    onDisconnect: { addListener: (f: () => void) => listen.gone.push(f) },
    say: (m: unknown) => listen.message.forEach(f => f(m)),
    close: () => listen.gone.forEach(f => f()),
  } satisfies BridgePort & Record<string, unknown>;
  return p;
}
const msg = (name: string | null, depth: number, origin: string, media: object | null, title = 'Une vidéo') => ({
  link: { name, depth, origin },
  title,
  site: new URL(origin).hostname,
  media,
});
const settle = () => new Promise(r => setTimeout(r, 0));
const S = () => useSound.getState();

afterEach(() => {
  for (const s of S().sources) S().unregister(s.id);
  useSound.setState({ settings: DEFAULT_SOUND, loaded: false });
});

describe('the bridge', () => {
  test('a frame of the Navigateur: a source, its commands, its gain; another tab’s ignored; gone with its frame', async () => {
    useSound.setState({ settings: { ...DEFAULT_SOUND, volume: 50 }, loaded: true });
    const b = createBridge({ tab: Promise.resolve(7), parentOf: async () => null });
    const mine = port(7, 3),
      other = port(8, 3);
    b.connect(mine);
    b.connect(other);
    mine.say(msg('slp:web', 0, 'https://site.test', { state: 'playing', audible: true }, 'Le tarot'));
    other.say(msg('slp:web', 0, 'https://site.test', { state: 'playing', audible: true }));
    await settle();
    // never disconnected: port.disconnect() would close the channel for the panel of its tab too, without telling it
    expect(other.disconnect).not.toHaveBeenCalled();
    expect(other.sent).toEqual([]);
    expect(mine.sent).toEqual([{ type: 'gain', gain: 0.25 }]);
    expect(S().sources).toHaveLength(1);
    const s = S().sources[0]!;
    expect(s).toMatchObject({
      id: 'frame:doc-3',
      owner: { kind: 'app', id: 'web' },
      title: 'Le tarot',
      detail: 'Navigateur · site.test',
      state: 'playing',
      audible: true,
    });
    s.pause();
    s.play();
    expect(mine.sent.slice(1)).toEqual([
      { type: 'command', command: 'pause' },
      { type: 'command', command: 'play' },
    ]);
    mine.say(msg('slp:web', 0, 'https://site.test', { state: 'paused', audible: false }));
    await settle();
    expect(S().sources[0]?.state).toBe('paused');
    S().setVolume(100);
    b.pushGain();
    expect(mine.sent.at(-1)).toEqual({ type: 'gain', gain: 1 });
    mine.close();
    expect(S().sources).toEqual([]);
  });

  test('nothing left in the frame (media null): its source goes at once, back when it plays again', async () => {
    const b = createBridge({ tab: Promise.resolve(1), parentOf: async () => null });
    const p = port(1, 4);
    b.connect(p);
    p.say(msg('slp:web', 0, 'https://a.test', { state: 'paused', audible: false }));
    await settle();
    expect(S().sources.map(s => s.id)).toEqual(['frame:doc-4']);
    p.say(msg('slp:web', 0, 'https://a.test', null, 'Une autre page'));
    await settle();
    expect(S().sources).toEqual([]);
    p.say(msg('slp:web', 0, 'https://a.test', { state: 'playing', audible: true }, 'Une autre vidéo'));
    await settle();
    expect(S().sources.map(s => [s.title, s.state])).toEqual([['Une autre vidéo', 'playing']]);
    p.close();
    expect(S().sources).toEqual([]);
  });

  test('the same document on a new port: it takes the source and its commands; the old one closing: nothing', async () => {
    const b = createBridge({ tab: Promise.resolve(1), parentOf: async () => null });
    const old = port(1, 4, 'same'),
      again = port(1, 4, 'same');
    b.connect(old);
    old.say(msg('slp:web', 0, 'https://a.test', { state: 'playing', audible: true }));
    await settle();
    b.connect(again);
    await settle();
    S().sources[0]?.pause();
    expect(again.sent).toEqual([{ type: 'command', command: 'pause' }]);
    old.close();
    expect(S().sources.map(s => [s.id, s.state])).toEqual([['frame:same', 'playing']]);
    again.say(msg('slp:web', 0, 'https://a.test', null));
    await settle();
    expect(S().sources).toEqual([]);
    again.say(msg('slp:web', 0, 'https://a.test', { state: 'paused', audible: false }));
    await settle();
    again.close();
    expect(S().sources).toEqual([]);
  });

  test('a port closed before its tab is known: never kept', async () => {
    useSound.setState({ loaded: true });
    let known: (tab: number) => void = () => undefined;
    const b = createBridge({ tab: new Promise<number>(r => (known = r)), parentOf: async () => null });
    const p = port(1, 4);
    b.connect(p);
    p.say(msg('slp:web', 0, 'https://a.test', { state: 'playing', audible: true }));
    p.close();
    known(1);
    await settle();
    expect(S().sources).toEqual([]);
    b.pushGain();
    expect(p.sent).toEqual([]);
  });

  test('a message out of the schema is ignored; a hello makes no source', async () => {
    const b = createBridge({ tab: Promise.resolve(1), parentOf: async () => null });
    const p = port(1, 4);
    b.connect(p);
    p.say({ ...msg('slp:web', 0, 'https://a.test', { state: 'loud', audible: true }) });
    p.say({ ...msg('slp:web', 0, 'https://a.test', null) });
    await settle();
    expect(S().sources).toEqual([]);
  });

  test('a nested frame: linked by the frame tree to the named frame, else by its origin; an unnamed one ignored', async () => {
    const tree: Record<number, number> = { 9: 5, 5: 4 };
    const b = createBridge({ tab: Promise.resolve(1), parentOf: async (_t, id) => tree[id] ?? null });
    const top = port(1, 4),
      nested = port(1, 9),
      chat = port(1, 12),
      chatNested = port(1, 13);
    for (const p of [top, nested, chat, chatNested]) b.connect(p);
    top.say(msg('slp:web', 0, 'https://site.test', null));
    chat.say(msg(null, 0, 'https://www.youtube-nocookie.com', { state: 'playing', audible: true }));
    await settle();
    nested.say(msg(null, 2, 'https://site.test', { state: 'playing', audible: true }));
    chatNested.say(msg(null, 1, 'https://www.youtube-nocookie.com', { state: 'playing', audible: true }));
    await settle();
    expect(S().sources.map(s => [s.id, s.owner.id])).toEqual([['frame:doc-9', 'web']]);

    // no frame tree (the tracking not given): the origin of the direct frame
    const b2 = createBridge({ tab: Promise.resolve(2), parentOf: async () => null });
    const top2 = port(2, 4, 'd4'),
      nested2 = port(2, 9, 'd9');
    b2.connect(top2);
    b2.connect(nested2);
    top2.say(msg('slp:web', 0, 'https://site.test', null));
    await settle();
    nested2.say(msg(null, 1, 'https://site.test', { state: 'paused', audible: false }));
    await settle();
    expect(S().sources.map(s => s.id)).toContain('frame:d9');
  });
});
