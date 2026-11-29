// The panel's part of the unread count (unread.ts): the last id seen, the drawer's setting, « seen », where it shows.
import { describe, expect, test } from 'vitest';
import { chatSeen, lastMessageId, shownUnread, unreadPlaces, type CountedMessage } from './unread';

const MIA = 'mia';
const msg = (id: number, from: string | null, kind = 'text'): CountedMessage => ({ id, from, kind });

describe("the panel's part (the rule itself: @slopesque/shared, unread.test.ts)", () => {
  test('lastMessageId: the highest id, 0 when empty', () => {
    expect(lastMessageId([msg(4, MIA), msg(9, MIA, 'vote'), msg(6, null, 'system')])).toBe(9);
    expect(lastMessageId([])).toBe(0);
  });
  test('the drawer under the setting: « all » shows the count; « off » and « mentions » (no mentions yet) nothing', () => {
    expect(shownUnread(3, 'all')).toBe(3);
    expect(shownUnread(3, 'off')).toBe(0);
    expect(shownUnread(3, 'mentions')).toBe(0);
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
