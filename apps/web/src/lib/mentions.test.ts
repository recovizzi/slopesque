import type { CardsView, MemberView, MessageView, Quote, RoomState } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import {
  activityHint,
  applyMention,
  mentionMarks,
  mentionQuery,
  mentionSuggestions,
  quoteMarks,
  specialSuggestions,
} from './mentions';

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
    const seat = (player: string | null) => ({
      id: `s-${player}`,
      player,
      scorer: null,
      bot: 'P',
      holder: player,
      freedAt: null,
    });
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
    const cards = { activity: 'cards', cardGame: 'tdc', playerCount: null } as const;
    expect(activityHint(room(cards, ['lea', 'hugo'], [seat('leo'), seat(null)]), 'lea')).toBe('les joueurs à la table');
    expect(activityHint(room(cards, ['lea', 'hugo'], [seat('lea'), seat(null)]), 'lea')).toBeNull(); // Hugo watches
  });
  test('taken: the « @… » before the caret becomes « @name »', () => {
    expect(applyMention('salut @hu', 'Hugo')).toBe('salut @Hugo ');
    expect(applyMention('@', 'Léa')).toBe('@Léa ');
  });
});
