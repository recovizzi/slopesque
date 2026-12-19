// The unread rule (unread.ts), shared by the panel's drawer, the server's count and the extension icon's badge: which
// messages count after the last seen and which of them mention me, the setting (four, « Hors jeux » reading the room's
// activity) and the tone, « 9+ », the label.
import { describe, expect, test } from 'vitest';
import {
  countText,
  isPlayerMessage,
  notifyMode,
  NOTIFY_MODES,
  UNREAD_CAP,
  unreadBadge,
  unreadLabel,
  unreadTally,
  type CountedMessage,
} from './unread.js';

const ME = 'me',
  MIA = 'mia';
const msg = (id: number, from: string | null, kind = 'text'): CountedMessage => ({ id, from, kind });

describe('isPlayerMessage', () => {
  test("another player's text or picture counts", () => {
    expect(isPlayerMessage(msg(1, MIA), ME)).toBe(true);
    expect(isPlayerMessage(msg(1, MIA, 'media'), ME)).toBe(true);
    expect(isPlayerMessage(msg(1, MIA, 'proposal'), ME)).toBe(true); // the line of a published proposition
    expect(isPlayerMessage(msg(1, ME, 'proposal'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, MIA, 'book'), ME)).toBe(true); // the card of a published book
    expect(isPlayerMessage(msg(1, ME, 'book'), ME)).toBe(false);
  });
  test("mine, the room's system lines and the commands' results don't", () => {
    expect(isPlayerMessage(msg(1, ME), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, null, 'system'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, null, 'credit'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, MIA, 'vote'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, MIA, 'poll'), ME)).toBe(false);
    expect(isPlayerMessage(msg(1, MIA, 'removed'), ME)).toBe(false); // « Image retirée »: no longer counted
  });
});

describe('unreadTally', () => {
  const at = (id: string) => ({ mentions: [{ id, at: 0, len: 4 }] });
  const chat = [
    msg(4, MIA),
    msg(5, null, 'system'),
    { ...msg(6, MIA), data: at(ME) },
    { ...msg(7, ME), data: at(ME) }, // mine: never counted, even if I name myself
    { ...msg(8, MIA, 'media'), data: at('leo') }, // mentions someone else
    { ...msg(9, MIA, 'vote'), data: at(ME) }, // not a player's message
  ];
  test('only the players’ messages after the last seen, and those of them that mention me', () => {
    expect(unreadTally(chat, ME, 5)).toEqual({ count: 2, mentionCount: 1 }); // 6 (mentions me) and 8
    expect(unreadTally(chat, ME, 3)).toEqual({ count: 3, mentionCount: 1 });
    expect(unreadTally(chat, ME, 6)).toEqual({ count: 1, mentionCount: 0 });
    expect(unreadTally(chat, ME, 9)).toEqual({ count: 0, mentionCount: 0 });
  });
  test('a published proposition’s line counts, and notifies who it quotes (add-proposals-app)', () => {
    const line = (id: number, quoted: string[]) => ({
      ...msg(id, MIA, 'proposal'),
      data: {
        proposal: { id: 1, title: 'Des tapis' },
        mentions: quoted.map((q, i) => ({ id: q, at: 3 + i * 6, len: 5 })),
      },
    });
    expect(unreadTally([line(1, []), line(2, [ME]), line(3, ['leo'])], ME, 0)).toEqual({ count: 3, mentionCount: 1 });
    expect(unreadBadge({ count: 3, mentionCount: 1 }, 'mentions').count).toBe(1);
  });
  test('any order: an older page prepended does not count', () => {
    expect(unreadTally([msg(1, MIA), { ...msg(2, MIA), data: at(ME) }, ...chat], ME, 7)).toEqual({
      count: 1,
      mentionCount: 0,
    });
  });
  test('a reply to my message, an « @everyone », an « @activity » that holds me: each a mention of me', () => {
    const special = (w: string, participants?: string[]) => ({
      mentions: [{ special: w, at: 0, len: 9 }],
      participants,
    });
    const replies = [
      { ...msg(1, MIA), reply: { from: ME } },
      { ...msg(2, MIA), reply: { from: 'leo' } },
      { ...msg(3, MIA), data: special('everyone') },
      { ...msg(4, MIA), data: special('activity', [ME]) },
      { ...msg(5, MIA), data: special('activity', ['leo']) },
    ];
    expect(unreadTally(replies, ME, 0)).toEqual({ count: 5, mentionCount: 3 });
  });
  test('malformed mentions are no mention', () => {
    expect(unreadTally([{ ...msg(1, MIA), data: { mentions: [{ id: ME }] } }], ME, 0)).toEqual({
      count: 1,
      mentionCount: 0,
    });
  });
});

describe('the setting, the tone and the label (unreadBadge)', () => {
  const plain = { count: 3, mentionCount: 0 },
    one = { count: 3, mentionCount: 1 },
    two = { count: 3, mentionCount: 2 };
  const shown = (b: { count: number; tone: string }) => [b.count, b.tone];
  test('« Complètes »: every player’s message, red; blue when one mentions me; in a game as in the Chat', () => {
    for (const inGame of [false, true]) {
      expect(unreadBadge(plain, 'all', inGame)).toEqual({ count: 3, tone: 'danger', label: '3 nouveaux messages' });
      expect(unreadBadge(one, 'all', inGame)).toEqual({
        count: 3,
        tone: 'accent',
        label: '3 nouveaux messages, dont une mention',
      });
      expect(unreadBadge(two, 'all', inGame).label).toBe('3 nouveaux messages, dont 2 mentions');
    }
  });
  test('« Uniquement les mentions »: the messages that mention me, blue; nothing without one; in a game alike', () => {
    for (const inGame of [false, true]) {
      expect(unreadBadge(plain, 'mentions', inGame).count).toBe(0);
      expect(unreadBadge(one, 'mentions', inGame)).toEqual({ count: 1, tone: 'accent', label: '1 nouvelle mention' });
      expect(unreadBadge(two, 'mentions', inGame)).toEqual({ count: 2, tone: 'accent', label: '2 nouvelles mentions' });
    }
  });
  test('« Hors jeux »: as « Complètes » in the Chat activity, as « Uniquement les mentions » in a game', () => {
    expect(shown(unreadBadge(plain, 'outside-games'))).toEqual([3, 'danger']);
    expect(shown(unreadBadge(one, 'outside-games'))).toEqual([3, 'accent']);
    expect(unreadBadge(plain, 'outside-games', true).count).toBe(0);
    expect(unreadBadge(one, 'outside-games', true)).toEqual({ count: 1, tone: 'accent', label: '1 nouvelle mention' });
  });
  test('« Désactivées »: nothing, mention or not, game or not', () => {
    for (const t of [plain, one, two])
      for (const inGame of [false, true]) expect(unreadBadge(t, 'off', inGame).count).toBe(0);
  });
  test('nothing to show at 0, whatever the setting', () => {
    for (const mode of NOTIFY_MODES)
      for (const inGame of [false, true])
        expect(unreadBadge({ count: 0, mentionCount: 0 }, mode, inGame).count).toBe(0);
  });
  test('the cap counts both: « 9+ » of messages, « 9+ » of mentions', () => {
    const capped = { count: UNREAD_CAP, mentionCount: UNREAD_CAP };
    expect(countText(unreadBadge(capped, 'all').count)).toBe('9+');
    expect(countText(unreadBadge(capped, 'mentions').count)).toBe('9+');
  });
});

describe('the setting kept on a device (notifyMode)', () => {
  test('the four settings, in the order of the list', () => {
    expect(NOTIFY_MODES).toEqual(['off', 'mentions', 'outside-games', 'all']);
    for (const mode of NOTIFY_MODES) expect(notifyMode(mode)).toBe(mode);
  });
  test('an unknown, old or missing value: « Complètes »', () => {
    for (const v of [undefined, null, '', 'some', 3]) expect(notifyMode(v)).toBe('all');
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
