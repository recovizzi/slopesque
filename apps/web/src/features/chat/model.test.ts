import type { CardsView, MemberView, MessageView, Quote, RoomState } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import {
  activityHint,
  applyMention,
  cssUrl,
  editableIds,
  fmtSize,
  freshCount,
  fullQuoteParts,
  inScope,
  lineKind,
  mentionMarks,
  mentionQuery,
  mentionSuggestions,
  nearBottom,
  nearTop,
  quoteMarks,
  quoted,
  quoteParts,
  reactionLabel,
  reactionNames,
  removedLabel,
  specialSuggestions,
  unreadCount,
  unreadTitle,
} from './model';
import { member } from '../../testing/room';

const msg = (p: Partial<MessageView>): MessageView => ({
  id: 1,
  from: 'u1',
  kind: 'text',
  text: '',
  at: 0,
  reply: null,
  reactions: {},
  media: null,
  preview: null,
  data: null,
  scope: null,
  editedAt: null,
  ...p,
});

describe('scrolling', () => {
  test('at the bottom under 40 px from it; at the top under 40 px', () => {
    expect(nearBottom({ scrollHeight: 1000, scrollTop: 561, clientHeight: 400 })).toBe(true);
    expect(nearBottom({ scrollHeight: 1000, scrollTop: 560, clientHeight: 400 })).toBe(false);
    expect(nearTop({ scrollTop: 39 })).toBe(true);
    expect(nearTop({ scrollTop: 40 })).toBe(false);
  });

  test("the button counts the new lines shown: another session's game lines left out", () => {
    const list = [msg({ id: 4 }), msg({ id: 5, scope: 'cards:2' }), msg({ id: 6, scope: 'cards:3' }), msg({ id: 7 })];
    expect(freshCount(list, 4, 'cards:3')).toBe(2);
    expect(freshCount(list, 0, null)).toBe(2);
    expect(inScope(list[2]!, 'cards:3')).toBe(true);
  });

  test('its title and its count', () => {
    expect(unreadTitle(0)).toBe('Revenir en bas du chat');
    expect(unreadTitle(1)).toBe('1 nouveau message : revenir en bas');
    expect(unreadTitle(3)).toBe('3 nouveaux messages : revenir en bas');
    expect(unreadCount(12)).toBe('12');
    expect(unreadCount(100)).toBe('99+');
  });
});

describe('lines', () => {
  test('a vote, a poll, a credit only with their data; the room speaks as a system line', () => {
    expect(lineKind(msg({ kind: 'vote', data: { vote: {} } }))).toBe('vote');
    expect(lineKind(msg({ kind: 'vote' }))).toBe('message');
    expect(lineKind(msg({ kind: 'poll', data: { chatPoll: {} } }))).toBe('poll');
    expect(lineKind(msg({ kind: 'credit', data: {} }))).toBe('credit');
    expect(lineKind(msg({ kind: 'proposal', from: 'mia' }))).toBe('system'); // without its data: a line of the room
    expect(lineKind(msg({ kind: 'proposal', from: 'mia', data: { proposal: { id: 4, title: 'T' } } }))).toBe(
      'proposal',
    );
    expect(lineKind(msg({ kind: 'system' }))).toBe('system');
    expect(lineKind(msg({ kind: 'media' }))).toBe('message');
  });

  test('reactions: who, « Toi » for me; their label', () => {
    const members = new Map([['u2', member({ name: 'Hugo' })]]);
    expect(reactionNames(['u1', 'u2', 'u9'], members, 'u1')).toBe('Toi, Hugo, ?');
    expect(reactionLabel('😂', 1)).toBe('😂 : 1 réaction');
    expect(reactionLabel('😂', 2)).toBe('😂 : 2 réactions');
  });
});

describe('quotes', () => {
  const text = (t: string) => ({ kind: 'text', text: t });
  const plain = (t: string) => ({ kind: 'plain', text: t });
  test('a text as is; a picture said, with its text', () => {
    expect(quoteParts({ kind: 'text', text: 'salut' })).toEqual([text('salut')]);
    expect(quoteParts({ kind: 'media', text: '' })).toEqual([plain('📷 Image')]);
    expect(quoteParts({ kind: 'image', text: 'la vue' })).toEqual([plain('📷 '), text('la vue')]);
    expect(quoteParts({ kind: 'gif', text: '' })).toEqual([plain('GIF')]);
    expect(quoteParts({ kind: 'sticker', text: 'bravo' })).toEqual([plain('Sticker'), plain(' · '), text('bravo')]);
  });

  test('an image past its week: « Image expirée »', () => {
    expect(quoteParts({ kind: 'media', text: 'vue', expired: true })).toEqual([
      plain('📷 '),
      { kind: 'em', text: 'Image expirée' },
      plain(' · '),
      text('vue'),
    ]);
  });

  test('a picture taken off by its author: « Image retirée », « Sticker retiré », « GIF retiré »', () => {
    const em = (t: string) => [{ kind: 'em', text: t }];
    expect(quoteParts({ kind: 'image', text: '', removed: true })).toEqual(em('Image retirée'));
    expect(quoteParts({ kind: 'sticker', text: '', removed: true })).toEqual(em('Sticker retiré'));
    expect(fullQuoteParts({ kind: 'gif', text: '', removed: true })).toEqual(em('GIF retiré'));
    expect(removedLabel('image')).toBe('Image retirée');
  });

  test('a message of the list as a quote reads it: its picture’s kind, taken off or not', () => {
    const base = { id: 1, from: 'lea', at: 0, reply: null, reactions: {} };
    const none = { media: null, preview: null, data: null, scope: null, editedAt: null };
    const still = { full: null, animated: false, frames: 1, w: 1, h: 1, gif: null } as const;
    const sticker = { kind: 'sticker', src: 's', ...still, removed: false } as const;
    expect(quoted({ ...base, ...none, kind: 'media', text: 'yo', media: sticker })).toEqual({
      kind: 'sticker',
      text: 'yo',
    });
    expect(
      quoted({ ...base, ...none, kind: 'removed', text: '', media: { ...sticker, src: null, removed: true } }),
    ).toEqual({
      kind: 'sticker',
      text: '',
      removed: true,
    });
    expect(quoted({ ...base, ...none, kind: 'text', text: 'a' })).toEqual({ kind: 'text', text: 'a' });
  });

  test('the bubble: a text whole, even marked expired; a picture as in a quote', () => {
    expect(fullQuoteParts({ kind: 'text', text: 'a', expired: true })).toEqual([text('a')]);
    expect(fullQuoteParts({ kind: 'sticker', text: '' })).toEqual([plain('Sticker')]);
  });
});

describe('formats', () => {
  test('sizes in Ko and Mo', () => {
    expect(fmtSize(10)).toBe('1 Ko');
    expect(fmtSize(300 * 1024)).toBe('300 Ko');
    expect(fmtSize(2.5 * 1024 * 1024)).toBe('2,5 Mo');
  });

  test('a picture in a CSS url(): quoted, never closed early', () => {
    expect(cssUrl('https://i.test/a.jpg')).toBe('url("https://i.test/a.jpg")');
    expect(cssUrl('https://i.test/a").jpg')).toBe('url("https://i.test/a\\").jpg")');
    expect(cssUrl('a\\b\nc')).toBe('url("a\\\\b\\a c")');
  });
});

describe('mentions', () => {
  const members = [
    { id: 'lea', name: 'Léa', hue: 200, photo: null },
    { id: 'hugo', name: 'Hugo', hue: 30, photo: null },
    { id: 'leo', name: 'Léon', hue: 90, photo: null },
    { id: 'anon', name: '', hue: 10, photo: null },
  ] as MemberView[];
  test('as shown: the current name and hue, the name written once gone, mine marked', () => {
    const m = msg({
      text: '@Hugo et @Zoé',
      data: {
        mentions: [
          { id: 'hugo', at: 0, len: 5 },
          { id: 'zoe', at: 9, len: 4 },
        ],
      },
    });
    const byId = new Map(members.map(x => [x.id, x]));
    expect(mentionMarks(m, byId, 'hugo')).toEqual([
      { at: 0, len: 5, name: 'Hugo', hue: 30, me: true },
      { at: 9, len: 4, name: 'Zoé', hue: null, me: false },
    ]);
    byId.set('hugo', { ...byId.get('hugo')!, name: 'Hugues' });
    expect(mentionMarks(m, byId, 'lea')[0]).toEqual({ at: 0, len: 5, name: 'Hugues', hue: 30, me: false });
    expect(mentionMarks(msg({ text: 'rien' }), byId, 'lea')).toEqual([]);
    // a quote, the same way: from the mentions it kept
    const q: Quote = {
      id: 1,
      from: 'lea',
      text: '@Hugo et @Zoé',
      kind: 'text',
      gone: false,
      expired: false,
      removed: false,
      mentions: [],
    };
    const kept = [
      { id: 'hugo', at: 0, len: 5 },
      { id: 'zoe', at: 9, len: 4 },
    ];
    expect(quoteMarks({ ...q, mentions: kept }, byId, 'lea')).toEqual([
      { at: 0, len: 5, name: 'Hugues', hue: 30, me: false },
      { at: 9, len: 4, name: 'Zoé', hue: null, me: false },
    ]);
    expect(quoteMarks(q, byId, 'lea')).toEqual([]);
  });
  test('what is typed after « @ », at the start or after a space or a sign only', () => {
    expect(mentionQuery('@')).toBe('');
    expect(mentionQuery('salut @lé')).toBe('lé');
    expect(mentionQuery('(@Hu')).toBe('Hu');
    expect(mentionQuery('lea@exemple')).toBeNull();
    expect(mentionQuery('salut')).toBeNull();
  });
  test('suggested: the names that start with it, then those that hold it, accents and case aside; not me', () => {
    expect(mentionSuggestions('le', members, 'lea').map(s => s.code)).toEqual(['Léon']);
    expect(mentionSuggestions('', members, 'lea').map(s => s.code)).toEqual(['Hugo', 'Léon']);
    expect(mentionSuggestions('o', members, 'x').map(s => s.code)).toEqual(['Hugo', 'Léon']);
    expect(mentionSuggestions('ug', members, 'lea')[0]).toEqual({
      code: 'Hugo',
      who: { id: 'hugo', hue: 30, photo: null },
    });
  });
  test('« @everyone » and « @activity » as shown: the word written, special, mine when they include me', () => {
    const byId = new Map(members.map(x => [x.id, x]));
    const m = msg({
      from: 'lea',
      text: '@everyone @activity',
      data: {
        mentions: [
          { special: 'everyone', at: 0, len: 9 },
          { special: 'activity', at: 10, len: 9 },
        ],
        participants: ['hugo'],
      },
    });
    expect(mentionMarks(m, byId, 'hugo')).toEqual([
      { at: 0, len: 9, name: 'everyone', hue: null, special: true, me: true },
      { at: 10, len: 9, name: 'activity', hue: null, special: true, me: true },
    ]);
    expect(mentionMarks(m, byId, 'leo').map(x => x.me)).toEqual([true, false]);
    expect(mentionMarks(m, byId, 'lea').map(x => x.me)).toEqual([false, false]); // my own message
  });
  test('suggested first: « @everyone », then « @activity » when it has someone, filtered by what is typed', () => {
    expect(specialSuggestions('', 'les membres présents')).toEqual([
      { code: 'everyone', special: 'tout le salon' },
      { code: 'activity', special: 'les membres présents' },
    ]);
    expect(specialSuggestions('', null).map(s => s.code)).toEqual(['everyone']);
    expect(specialSuggestions('Act', 'x').map(s => s.code)).toEqual(['activity']);
    expect(specialSuggestions('hu', 'x')).toEqual([]);
  });
  test('who « @activity » targets: the seated players at a card table, else the members present; not me', () => {
    const seat = (user: string | null) => ({ id: `s-${user}`, user, credit: null, bot: 'P', held: user, freed: null });
    const room = (
      activity: RoomState['activity'],
      present: string[],
      seats: CardsView['seats'] = [],
    ): Pick<RoomState, 'activity' | 'members' | 'cards'> => ({
      activity,
      members: members.map(x => ({ ...x, presence: present.includes(x.id) ? 'here' : 'away' })),
      cards: { seats } as CardsView,
    });
    expect(activityHint(room({ activity: 'disk', mode: null }, ['lea', 'hugo']), 'lea')).toBe('les membres présents');
    expect(activityHint(room({ activity: 'chat' }, ['lea']), 'lea')).toBeNull();
    const cards = { activity: 'cards', cardGame: 'tdc', players: null } as const;
    expect(activityHint(room(cards, ['lea', 'hugo'], [seat('leo'), seat(null)]), 'lea')).toBe('les joueurs à la table');
    expect(activityHint(room(cards, ['lea', 'hugo'], [seat('lea'), seat(null)]), 'lea')).toBeNull(); // Hugo watches
  });
  test('taken: the « @… » before the caret becomes « @name »', () => {
    expect(applyMention('salut @hu', 'Hugo')).toBe('salut @Hugo ');
    expect(applyMention('@', 'Léa')).toBe('@Léa ');
  });
});

describe('editableIds (openspec: add-message-edit)', () => {
  const m = (id: number, from: string, at: number, kind: MessageView['kind'] = 'text', text = 'x') =>
    ({ id, from, kind, text, at, reply: null, reactions: {} }) as MessageView;
  const now = 10 * 60_000;
  test('my texts and pictures (with or without text), sent less than 5 minutes ago, oldest first', () => {
    const list = [
      m(1, 'lea', now - 5 * 60_000), // 5 min: no longer
      m(2, 'lea', now - 5 * 60_000 + 1000), // 4 min 59 s
      m(3, 'hugo', now - 1000),
      m(4, 'lea', now - 900, 'vote'),
      m(5, 'lea', now - 800, 'media', ''),
      m(6, 'lea', now - 700, 'media'),
      m(7, 'lea', now),
      m(8, 'lea', now, 'removed', ''), // a picture taken off: nothing left to edit
    ];
    expect(editableIds(list, 'lea', now)).toEqual([2, 5, 6, 7]);
    expect(editableIds(list, 'hugo', now)).toEqual([3]);
    expect(editableIds([], 'lea', now)).toEqual([]);
  });
  test('stops at the messages well past the window: the older ones are never read', () => {
    const old = m(1, 'lea', now - 7 * 60_000);
    const list = [old, m(2, 'lea', now - 6 * 60_000 - 1), m(3, 'lea', now - 1000)];
    expect(editableIds(list, 'lea', now)).toEqual([3]);
    // a message written at once with another, a little out of order, is still read
    expect(editableIds([m(1, 'lea', now - 1000), m(2, 'lea', now - 5 * 60_000 - 30_000)], 'lea', now)).toEqual([1]);
  });
});
