import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PROTOCOL_VERSION, RETENTION, type ChatPage, type MessageOf } from '@slopesque/shared';
import { loadChat, mergeChat, saveChat } from './chat-cache';

const NOW = Date.now();
const msg = (id: number, at = NOW): MessageOf<'text'> => ({
  id,
  from: 'a',
  kind: 'text',
  text: `m${id}`,
  at,
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
});
const page = (ids: number[], extra: Partial<ChatPage> = {}): ChatPage => ({
  messages: ids.map(i => msg(i)),
  more: false,
  start: 'begin',
  after: null,
  ...extra,
});
const ids = (p: ChatPage) => p.messages.map(m => m.id);

describe('mergeChat', () => {
  test('no page kept: the server page is taken as it is', () => {
    expect(mergeChat(null, page([5, 6], { more: true, start: null }))).toEqual(
      page([5, 6], { more: true, start: null }),
    );
  });
  test('`after`: what follows it replaces the end, the older ones and their flags are kept', () => {
    const had = page([1, 2, 3], { more: true, start: null });
    const m = mergeChat(had, page([3, 4], { after: 2 }));
    expect(ids(m)).toEqual([1, 2, 3, 4]);
    expect(m.more).toBe(true);
    expect(m.start).toBeNull();
  });
  test('`after` with older messages the server rewrote: they replace ours in place (add-stickers-app)', () => {
    const had = page([1, 2, 3, 4], { more: true, start: null });
    const back = page([4, 5], { after: 3 });
    back.messages.unshift({ ...msg(2), text: 'renamed' });
    const m = mergeChat(had, back);
    expect(ids(m)).toEqual([1, 2, 3, 4, 5]);
    expect(m.messages[1]!.text).toBe('renamed');
    expect(m.more).toBe(true);
  });
  test('an overlapping page refreshes the last messages and keeps the older ones', () => {
    const m = mergeChat(page([1, 2, 3, 4], { more: true, start: null }), page([3, 4, 5]));
    expect(ids(m)).toEqual([1, 2, 3, 4, 5]);
    expect(m.more).toBe(true);
  });
  test('a page after a gap replaces everything', () => {
    const m = mergeChat(page([1, 2]), page([10, 11], { more: true, start: null }));
    expect(ids(m)).toEqual([10, 11]);
    expect(m.more).toBe(true);
    expect(m.start).toBeNull();
  });
});

describe('loadChat / saveChat', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size;
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  test('nothing kept: null', () => {
    expect(loadChat('s', 'r', 'me')).toBeNull();
  });
  test('what is saved is loaded again, per server, room and player', () => {
    saveChat('s', 'r', 'me', page([1, 2]));
    expect(ids(loadChat('s', 'r', 'me')!)).toEqual([1, 2]);
    expect(loadChat('s', 'r', 'you')).toBeNull();
    expect(loadChat('s', 'other', 'me')).toBeNull();
  });
  test('only the 300 last are kept, and the page then says there is more before', () => {
    saveChat('s', 'r', 'me', page(Array.from({ length: 350 }, (_, i) => i + 1)));
    const c = loadChat('s', 'r', 'me')!;
    expect(c.messages).toHaveLength(300);
    expect(c.messages[0]!.id).toBe(51);
    expect(c.more).toBe(true);
    expect(c.start).toBeNull();
  });
  test("a message's mentions are kept with it", () => {
    const mentions = [{ id: 'b', at: 0, len: 4 }];
    saveChat('s', 'r', 'me', {
      messages: [{ ...msg(1), text: '@Léa', data: { mentions } }],
      more: false,
      start: null,
      after: null,
    });
    expect(loadChat('s', 'r', 'me')!.messages[0]!.data).toEqual({ mentions });
  });
  test("another protocol's chat is never read, and dropped from the device; the other keys stay", () => {
    const kept = JSON.stringify({ messages: [msg(1)], more: false, start: 'begin' });
    store.set('slp-chat:s|r|me', kept); // before the chats were kept by version (protocol 1, the extension 0.1.0)
    store.set(`slp-chat:v${PROTOCOL_VERSION + 1}:s|r|me`, kept);
    store.set(`slp-chat:v${PROTOCOL_VERSION}:s|r|me`, kept); // this protocol's, before its names (update-wire-names)
    store.set('slp-draft:s|r|me', '{}');
    expect(loadChat('s', 'r', 'me')).toBeNull();
    expect([...store.keys()]).toEqual(['slp-draft:s|r|me']);
    saveChat('s', 'r', 'me', page([2]));
    expect(ids(loadChat('s', 'r', 'me')!)).toEqual([2]);
  });
  test('the messages the server deleted (past the retention) are left out', () => {
    const old = msg(1, Date.now() - RETENTION.messages - 1000);
    saveChat('s', 'r', 'me', { messages: [old, msg(2)], more: false, start: 'begin', after: null });
    expect(ids(loadChat('s', 'r', 'me')!)).toEqual([2]);
    saveChat('s', 'r', 'me', { messages: [old], more: false, start: 'begin', after: null });
    expect(loadChat('s', 'r', 'me')).toBeNull();
  });
  test('a broken entry is null, a refused write is silent', () => {
    store.set(`slp-chat:v${PROTOCOL_VERSION}-names:s|r|me`, '{nope');
    expect(loadChat('s', 'r', 'me')).toBeNull();
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    });
    expect(() => saveChat('s', 'r', 'me', page([1]))).not.toThrow();
  });
});
