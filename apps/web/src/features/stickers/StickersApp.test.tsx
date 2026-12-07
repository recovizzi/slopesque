// @vitest-environment happy-dom
// The Stickers et emoji app (openspec add-stickers-app): its tabs and their limits, the sort, the emoji's search, a
// picture's sheet and its actions, the confirmations (always to delete; renaming another's says whose it is; my own
// emoji renamed at once), offline, a full library.
import type { EmojiView, MemberView, StickerView } from '@slopesque/shared';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { account, roomState } from '../../testing/room';

const calls: [string, unknown][] = [];
vi.mock('../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    return Promise.resolve({ ok: true, value: null });
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { forget } = await import('../apps/memory');
const { onChatInsert } = await import('../chat/insert');
const { StickersApp } = await import('./StickersApp');
const { openLibrary } = await import('./open');

const base = { w: 64, h: 64, bytes: 12_000, updatedBy: null, updatedAt: null };
const sticker = (id: string, at: number, animated = false, by = 'lea'): StickerView => ({
  ...base,
  id,
  src: `/media/${id}`,
  animated,
  by,
  at,
});
const emo = (name: string, at: number, by = 'lea', more: Partial<EmojiView> = {}): EmojiView => ({
  ...base,
  id: `id-${name}`,
  name,
  url: `/media/${name}`,
  animated: false,
  by,
  at,
  ...more,
});
const members = [
  { id: 'lea', name: 'Léa' },
  { id: 'tom', name: 'Tom' },
] as MemberView[];
function setRoom(stickers: StickerView[], emoji: EmojiView[]) {
  useStore.setState({
    room: roomState({
      members,
      stickers,
      emoji,
      room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    }),
  });
}

beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  forget('http://s|me', 'stickers'); // the tab, the orders, the sheet of the test before
  useApps.getState().load('http://s|me');
  useApps.getState().launch('stickers');
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), conn: 'ok' });
  setRoom(
    [sticker('s1', 1), sticker('s2', 3, true), sticker('s3', 2, false, 'tom')],
    [emo('chat', 1), emo('miaou', 2), emo('mouche', 3, 'tom', { updatedBy: 'lea', updatedAt: 4 })],
  );
});
afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null, conn: 'idle' });
});

const tiles = () => [...document.querySelectorAll<HTMLElement>('.lib-grid .sticker-item')];
const tab = (name: RegExp) => screen.getByRole('tab', { name });

test('two tabs with their counts and limits, the stickers newest first, the GIF badged', () => {
  render(<StickersApp />);
  expect(tab(/^Stickers/).textContent).toBe('Stickers 3/60');
  expect(tab(/^Emoji/).textContent).toBe('Emoji 3/100');
  expect(tiles().map(t => t.dataset.sticker)).toEqual(['s2', 's3', 's1']);
  expect(document.querySelectorAll('.lib-grid .image-grid-badge')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Ajouter' })).toHaveProperty('disabled', false);
  expect(document.querySelector('.lib-search')).toBeNull(); // no search for the stickers
});

test('the sort: a menu of the tab’s orders, the one chosen ticked, kept per tab', async () => {
  render(<StickersApp />);
  await userEvent.click(screen.getByRole('button', { name: 'Récents' }));
  expect(screen.getAllByRole('menuitemradio').map(m => m.textContent)).toEqual([
    'Plus récents d’abord',
    'Plus anciens d’abord',
    'GIF d’abord',
    'Images fixes d’abord',
  ]);
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'Images fixes d’abord' }));
  expect(tiles().map(t => t.dataset.sticker)).toEqual(['s3', 's1', 's2']);
  await userEvent.click(screen.getByRole('button', { name: 'Fixes' }));
  expect(screen.getByRole('menuitemradio', { name: 'Images fixes d’abord' }).getAttribute('aria-checked')).toBe('true');
  await userEvent.click(tab(/^Emoji/));
  await userEvent.click(screen.getByRole('button', { name: 'Récents' }));
  expect(screen.getAllByRole('menuitemradio')).toHaveLength(6);
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'Nom, de A à Z' }));
  expect(tiles().map(t => t.dataset.emoji)).toEqual(['chat', 'miaou', 'mouche']);
});

test('the emoji’s search: the names that hold it, the part found marked, « N emoji sur M », none found', async () => {
  render(<StickersApp />);
  await userEvent.click(tab(/^Emoji/));
  await userEvent.type(screen.getByRole('searchbox', { name: 'Chercher un emoji' }), 'ch');
  expect(tiles().map(t => t.dataset.emoji)).toEqual(['mouche', 'chat']);
  expect([...document.querySelectorAll('.image-grid-caption mark')].map(m => m.textContent)).toEqual(['ch', 'ch']);
  expect(screen.getByText('2 emoji sur 3')).toBeTruthy();
  await userEvent.type(screen.getByRole('searchbox'), 'xyz');
  expect(screen.getByText('Aucun emoji ne s’appelle « chxyz » dans ce salon.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Effacer la recherche' }));
  expect(tiles()).toHaveLength(3);
});

test('« Gérer » from the chat: the app open takes the tab asked, its grid (the sheet open closed)', async () => {
  render(<StickersApp />);
  await userEvent.click(tiles()[1]!);
  expect(tiles()).toHaveLength(0);
  act(() => openLibrary('emoji'));
  expect(tab(/^Emoji/).getAttribute('aria-selected')).toBe('true');
  expect(tiles().map(t => t.dataset.emoji)).toHaveLength(3);
  act(() => openLibrary('stickers'));
  expect(tab(/^Stickers/).getAttribute('aria-selected')).toBe('true');
  expect(tiles()).toHaveLength(3);
});

describe('a sheet', () => {
  test('a sticker: in place of the grid, who added it, Envoyer at once, « Tous les stickers » back', async () => {
    render(<StickersApp />);
    await userEvent.click(tiles()[1]!); // s3, Tom's
    const sheet = document.querySelector<HTMLElement>('[data-sheet="sticker"]')!;
    expect(tiles()).toHaveLength(0);
    expect(sheet.textContent).toContain('Ajouté par Tom le');
    expect(sheet.textContent).toContain('64 × 64 · 12 Ko');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Envoyer' }));
    expect(calls).toEqual([['sticker:send', { id: 's3', text: '', replyTo: null, mentions: [] }]]);
    await userEvent.click(screen.getByRole('button', { name: 'Tous les stickers' }));
    expect(tiles()).toHaveLength(3);
  });

  test('deleting always asks: my sticker « Supprimer », another’s says whose it is and « pour tout le salon »', async () => {
    render(<StickersApp />);
    await userEvent.click(tiles()[2]!); // s1, mine
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    let dialog = screen.getByRole('alertdialog');
    expect(dialog.textContent).toContain('Supprimer ce sticker ?');
    expect(dialog.textContent).not.toContain('pas par toi');
    expect(calls).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    expect(calls).toEqual([['sticker:remove', { id: 's1' }]]);
    await userEvent.click(tiles()[1]!); // s3, Tom's: back on the grid after the deletion
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    dialog = screen.getByRole('alertdialog');
    expect(dialog.textContent).toContain('Ce sticker a été ajouté par Tom, pas par toi.');
    expect(within(dialog).getByRole('button', { name: 'Supprimer pour tout le salon' })).toBeTruthy();
  });

  test('an emoji: Envoyer, Insérer into the chat’s field, my own renamed at once', async () => {
    const taken: string[] = [];
    const stop = onChatInsert(t => taken.push(t));
    render(<StickersApp />);
    await userEvent.click(tab(/^Emoji/));
    await userEvent.click(tiles().find(t => t.dataset.emoji === 'chat')!);
    expect(screen.getByText(':chat:', { selector: '.lib-name' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Insérer' }));
    expect(taken).toEqual([':chat: ']);
    stop();
    await userEvent.click(screen.getAllByRole('button', { name: 'Renommer' })[0]!); // the pencil
    const field = screen.getByRole('textbox');
    await userEvent.clear(field);
    await userEvent.type(field, 'miaou');
    await userEvent.click(screen.getByRole('button', { name: 'Renommer' }));
    expect(screen.getByText('« miaou » est déjà le nom d’un emoji du salon.')).toBeTruthy();
    await userEvent.type(field, '2{Enter}');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(calls).toEqual([
      ['chat:send', { text: ':chat:', replyTo: null, mentions: [] }],
      ['emoji:rename', { id: 'id-chat', name: 'miaou2' }],
    ]);
  });

  test('renaming another’s emoji asks first, saying who added it and who changed it', async () => {
    render(<StickersApp />);
    await userEvent.click(tab(/^Emoji/));
    await userEvent.click(tiles().find(t => t.dataset.emoji === 'mouche')!);
    expect(document.querySelector('[data-sheet="emoji"]')!.textContent).toContain('Modifié par toi le');
    await userEvent.click(screen.getAllByRole('button', { name: 'Renommer' })[1]!); // the button (the pencil first)
    await userEvent.type(screen.getByRole('textbox'), '_bzz{Enter}');
    const dialog = screen.getByRole('alertdialog');
    expect(dialog.textContent).toContain('Renommer :mouche: en :mouche_bzz: ?');
    expect(dialog.textContent).toContain('Cet emoji a été ajouté par Tom (et modifié par toi), pas par toi.');
    expect(calls).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Renommer pour tout le salon' }));
    expect(calls).toEqual([['emoji:rename', { id: 'id-mouche', name: 'mouche_bzz' }]]);
  });
});

test('offline: the actions greyed, the grid and the sheets still shown', async () => {
  useStore.setState({ conn: 'offline' });
  render(<StickersApp />);
  expect(screen.getByRole('button', { name: 'Ajouter' })).toHaveProperty('disabled', true);
  await userEvent.click(tiles()[0]!);
  for (const name of ['Envoyer', 'Supprimer'])
    expect(screen.getByRole('button', { name })).toHaveProperty('disabled', true);
});

test('a full library: its count in red, « Ajouter » greyed, the note at the top of the grid', () => {
  setRoom(
    Array.from({ length: 60 }, (_, i) => sticker(`s${i}`, i)),
    [],
  );
  render(<StickersApp />);
  expect(document.querySelector('.lib-count.is-full')!.textContent).toBe('60/60');
  const add = screen.getByRole('button', { name: 'Ajouter' });
  expect(add).toHaveProperty('disabled', true);
  expect(add.title).toBe('La bibliothèque est pleine');
  expect(screen.getByText(/La bibliothèque est pleine : 60 stickers sur 60/)).toBeTruthy();
});

test('without a room: a word', () => {
  useStore.setState({ room: null });
  render(<StickersApp />);
  expect(screen.getByText('Rejoins un salon pour voir ses stickers et ses emoji.')).toBeTruthy();
});
