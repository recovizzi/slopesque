// The unread rule (unread.ts), shared by the panel's drawer, the server's count and the extension icon's badge: which
// messages count after the last seen, the setting and the tone, « 9+ », the label.
import { describe, expect, test } from 'vitest';
import {
  countText,
  isPlayerMessage,
  unreadBadge,
  unreadCount,
  unreadLabel,
  type CountedMessage,
  type NotifyMode,
} from './unread.js';

const ME = 'me',
  MIA = 'mia';
const msg = (id: number, from: string | null, kind = 'text'): CountedMessage => ({ id, from, kind });

describe('isPlayerMessage', () => {
  test("another player's text or picture counts", () => {
    expect(isPlayerMessage(msg(1, MIA), ME)).toBe(true);
    expect(isPlayerMessage(msg(1, MIA, 'media'), ME)).toBe(true);
  });
  test("mine, the room's system lines and the commands' results don't", () => {
    expect(isPlayerMessage(msg(1, ME), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, null, 'system'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, null, 'credit'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, MIA, 'vote'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, MIA, 'poll'), ME)).toBe(false);
  });
});

describe('unreadCount', () => {
  const chat = [
    msg(4, MIA),
    msg(5, null, 'system'),
    msg(6, MIA),
    msg(7, ME),
    msg(8, MIA, 'media'),
    msg(9, MIA, 'vote'),
  ];
  test('only the players’ messages after the last seen', () => {
    expect(unreadCount(chat, ME, 5)).toBe(2); // 6 and 8
    expect(unreadCount(chat, ME, 3)).toBe(3);
    expect(unreadCount(chat, ME, 9)).toBe(0);
  });
  test('any order: an older page prepended does not count', () => {
    expect(unreadCount([msg(1, MIA), msg(2, MIA), ...chat], ME, 7)).toBe(1);
  });
});

describe('the setting and the tone (unreadBadge)', () => {
  test('« all » shows the count, red; « off » and « mentions » (no mentions yet) show nothing', () => {
    expect(unreadBadge(3, 'all')).toEqual({ count: 3, tone: 'danger' });
    expect(unreadBadge(3, 'off').count).toBe(0);
    expect(unreadBadge(3, 'mentions').count).toBe(0);
  });
  test('a mention (CHAT-001, later) turns it blue, and is what « mentions » shows; « off » still shows nothing', () => {
    expect(unreadBadge(3, 'all', true)).toEqual({ count: 3, tone: 'accent' });
    expect(unreadBadge(3, 'mentions', true)).toEqual({ count: 3, tone: 'accent' });
    expect(unreadBadge(3, 'off', true).count).toBe(0);
  });
  test('nothing to show at 0, whatever the setting', () => {
    for (const mode of ['off', 'mentions', 'all'] as NotifyMode[]) expect(unreadBadge(0, mode, true).count).toBe(0);
  });
});

describe('the writing', () => {
  test('« 9+ » above 9, nothing at 0', () => {
    expect(countText(0)).toBe('');
    expect(countText(1)).toBe('1');
    expect(countText(9)).toBe('9');
    expect(countText(10)).toBe('9+');
    expect(countText(12)).toBe('9+');
  });
  test('the label, singular and plural', () => {
    expect(unreadLabel(1)).toBe('1 nouveau message');
    expect(unreadLabel(12)).toBe('12 nouveaux messages');
  });
});
