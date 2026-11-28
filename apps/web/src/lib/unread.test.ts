// The chat's unread count (unread.ts): which messages count, after the last seen, « 9+ », the setting.
import { describe, expect, test } from 'vitest';
import {
  chatSeen,
  countText,
  isPlayerMessage,
  lastMessageId,
  shownUnread,
  unreadCount,
  unreadLabel,
  unreadPlaces,
  type CountedMessage,
} from './unread';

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
  test('lastMessageId: the highest id, 0 when empty', () => {
    expect(lastMessageId(chat)).toBe(9);
    expect(lastMessageId([])).toBe(0);
  });
});

describe('the setting and the writing', () => {
  test('« all » shows the count; « off » and « mentions » (no mentions yet) show nothing', () => {
    expect(shownUnread(3, 'all')).toBe(3);
    expect(shownUnread(3, 'off')).toBe(0);
    expect(shownUnread(3, 'mentions')).toBe(0);
  });
  test('« 9+ » above 9, nothing at 0', () => {
    expect(countText(0)).toBe('');
    expect(countText(1)).toBe('1');
    expect(countText(9)).toBe('9');
    expect(countText(12)).toBe('9+');
  });
  test('the label, singular and plural', () => {
    expect(unreadLabel(1)).toBe('1 nouveau message');
    expect(unreadLabel(12)).toBe('12 nouveaux messages');
  });
});

describe('seen, and where the count shows', () => {
  test('seen: the Chat activity whatever the drawer; in a game, only the drawer open on its Chat tab', () => {
    for (const [open, tab] of [
      [false, 'chat'],
      [true, 'ranking'],
      [true, 'palmares'],
    ] as const)
      expect(chatSeen(true, open, tab)).toBe(true);
    expect(chatSeen(false, true, 'chat')).toBe(true);
    expect(chatSeen(false, false, 'chat')).toBe(false); // closed
    expect(chatSeen(false, true, 'ranking')).toBe(false); // Joueurs or Classement
    expect(chatSeen(false, true, 'palmares')).toBe(false);
  });
  test("one place: the drawer's button while it is closed, its Chat tab while it is open", () => {
    expect(unreadPlaces(2, false)).toEqual({ button: 2, tab: 0 });
    expect(unreadPlaces(2, true)).toEqual({ button: 0, tab: 2 });
    expect(unreadPlaces(0, true)).toEqual({ button: 0, tab: 0 });
  });
});
