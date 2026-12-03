// The Stickers et emoji app's rules (openspec add-stickers-app): the orders, the search, who added a picture, the
// size a picture is kept at, the review list's checks.
import type { LibraryItem } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import {
  keptSize,
  nameProblem,
  ORDERS,
  othersLine,
  overLimit,
  pastedImages,
  searchEmoji,
  sortLibrary,
  summary,
  weight,
  whoName,
  type Pending,
} from './model';

const item = (id: string, at: number, animated = false, name?: string): LibraryItem & { name?: string } => ({
  id,
  w: 10,
  h: 10,
  bytes: 100,
  animated,
  by: 'lea',
  at,
  updatedBy: null,
  updatedAt: null,
  ...(name ? { name } : {}),
});
const ids = (l: { id: string }[]) => l.map(x => x.id).join(' ');

describe('sortLibrary', () => {
  const list = [
    item('a', 1, false, 'zut'),
    item('b', 3, true, 'bof'),
    item('c', 2, false, 'miam'),
    item('d', 4, true, 'bof'),
  ];
  test('by date: the newest first by default, the oldest first', () => {
    expect(ids(sortLibrary(list, 'new'))).toBe('d b c a');
    expect(ids(sortLibrary(list, 'old'))).toBe('a c b d');
  });
  test('by name, each way; the same name, the newest first', () => {
    expect(ids(sortLibrary(list, 'az'))).toBe('d b c a');
    expect(ids(sortLibrary(list, 'za'))).toBe('a c d b');
  });
  test('by format: the GIFs first, or the still pictures first; each group the newest first', () => {
    expect(ids(sortLibrary(list, 'gif'))).toBe('d b c a');
    expect(ids(sortLibrary(list, 'still'))).toBe('c a d b');
  });
  test('the stickers have no name to sort by; the list given is left as it was', () => {
    expect(ORDERS.stickers).toEqual(['new', 'old', 'gif', 'still']);
    expect(ORDERS.emoji[0]).toBe('new');
    sortLibrary(list, 'old');
    expect(ids(list)).toBe('a b c d');
  });
});

test('searchEmoji: the names that hold it, the colons and the case left aside', () => {
  const list = [{ name: 'chat' }, { name: 'miaou' }, { name: 'mouche' }];
  expect(searchEmoji(list, 'ch').map(e => e.name)).toEqual(['chat', 'mouche']);
  expect(searchEmoji(list, ' :CHAT: ').map(e => e.name)).toEqual(['chat']);
  expect(searchEmoji(list, '')).toHaveLength(3);
});

test('whoName and othersLine: « toi », a member, « un ancien joueur »; who changed it said too', () => {
  const members = [
    { id: 'lea', name: 'Léa' },
    { id: 'tom', name: 'Tom' },
  ];
  expect(whoName('lea', members, 'lea')).toBe('toi');
  expect(whoName('tom', members, 'lea')).toBe('Tom');
  expect(whoName(null, members, 'lea')).toBe('un ancien joueur');
  expect(whoName('gone', members, 'lea')).toBe('un ancien joueur');
  const it = { ...item('e', 1), updatedBy: 'tom', updatedAt: 2 };
  expect(othersLine('emoji', it, members as never, 'max')).toBe(
    'Cet emoji a été ajouté par Léa (et modifié par Tom), pas par toi.',
  );
  expect(othersLine('stickers', item('s', 1), members as never, 'max')).toBe(
    'Ce sticker a été ajouté par Léa, pas par toi.',
  );
});

test('keptSize and weight: inside the side, never enlarged; Ko and Mo', () => {
  expect(keptSize(640, 440, 320)).toEqual({ w: 320, h: 220 });
  expect(keptSize(100, 50, 320)).toEqual({ w: 100, h: 50 });
  expect(keptSize(300, 600, 128)).toEqual({ w: 64, h: 128 });
  expect(weight(76_000)).toBe('76 Ko');
  expect(weight(1_400_000)).toBe('1,4 Mo');
});

describe('the review list', () => {
  let key = 0;
  const p = (kind: Pending['kind'], name = ''): Pending => ({
    file: new File([], `${name || 'x'}.png`),
    url: '',
    w: 10,
    h: 10,
    preview: true,
    animated: false,
    error: '',
    key: ++key,
    kind,
    name,
    send: false,
    failed: '',
  });
  test('an emoji name: its format, free in the room, free in the list; a sticker has none', () => {
    const a = p('emoji', 'gg'),
      b = p('emoji', 'ouf'),
      c = p('emoji', 'ouf'),
      d = p('emoji', 'Ouf!'),
      s = p('stickers');
    const list = [a, b, c, d, s];
    expect(nameProblem(a, list, ['gg'])).toBe('« gg » est déjà le nom d’un emoji du salon : choisis-en un autre.');
    expect(nameProblem(b, list, [])).toBe('« ouf » est déjà pris par une autre image de la liste.');
    expect(nameProblem(d, list, [])).toMatch(/^De 2 à 24 caractères/);
    expect(nameProblem(s, list, ['gg'])).toBe('');
    expect(nameProblem(b, [b], ['gg'])).toBe('');
  });
  test('the places left: « 1 place libre : retire 2 stickers de la liste », none at all, enough', () => {
    const three = [p('stickers'), p('stickers'), p('stickers')];
    expect(overLimit(three, { stickers: 59, emoji: 0 })).toBe('1 place libre : retire 2 stickers de la liste');
    expect(overLimit(three, { stickers: 60, emoji: 0 })).toBe(
      'Plus aucune place libre : retire 3 stickers de la liste',
    );
    expect(overLimit([p('emoji', 'a1'), p('emoji', 'a2')], { stickers: 0, emoji: 99 })).toBe(
      '1 place libre : retire 1 emoji de la liste',
    );
    expect(overLimit(three, { stickers: 57, emoji: 0 })).toBe('');
  });
  test('summary: what goes, for the whole room', () => {
    expect(summary([p('stickers'), p('emoji', 'a1'), p('emoji', 'a2')])).toBe(
      '1 sticker, 2 emoji · pour tout le salon',
    );
    expect(summary([p('stickers'), p('stickers')])).toBe('2 stickers · pour tout le salon');
  });
});

test('pastedImages: the images of a paste, none when the clipboard holds text', () => {
  const png = new File([], 'a.png', { type: 'image/png' }),
    txt = new File([], 'a.txt', { type: 'text/plain' });
  expect(pastedImages({ files: [png, txt], getData: () => '' })).toEqual([png]);
  expect(pastedImages({ files: [png], getData: () => 'cellule' })).toEqual([]);
});
