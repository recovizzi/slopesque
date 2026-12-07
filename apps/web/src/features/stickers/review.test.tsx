// @vitest-environment happy-dom
// The review list of the Stickers et emoji app (openspec add-stickers-app, « Ajouter des images »): files chosen or
// pasted come as cards (the open tab's kind, an emoji's name suggested and checked), the places left in the library
// said and blocking, each file added in order, the list dropped when the connection goes.
import type { EmojiView, MemberView, StickerView } from '@slopesque/shared';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { account, roomState } from '../../testing/room';

const calls: [string, unknown][] = [];
vi.mock('../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    return Promise.resolve({ ok: true, value: null });
  },
  upload: (usage: string) => {
    calls.push(['upload', usage]);
    return Promise.resolve({ ok: true, value: { id: `m-${calls.length}` } });
  },
}));
vi.mock('../../lib/image-file', () => ({
  readPicture: (file: File) =>
    Promise.resolve({
      file,
      url: `blob:${file.name}`,
      w: 640,
      h: 440,
      preview: true,
      animated: file.type === 'image/gif',
      error: '',
    }),
}));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { forget } = await import('../apps/memory');
const { StickersApp } = await import('./StickersApp');

const sticker = (i: number): StickerView => ({
  id: `s${i}`,
  src: `/media/s${i}`,
  w: 64,
  h: 64,
  bytes: 1000,
  animated: false,
  by: 'lea',
  at: i,
  updatedBy: null,
  updatedAt: null,
});
const gg: EmojiView = { ...sticker(0), id: 'e1', name: 'gg', url: '/media/gg' };
function setRoom(stickers: number) {
  useStore.setState({
    room: roomState({
      members: [{ id: 'lea', name: 'Léa' }] as MemberView[],
      stickers: Array.from({ length: stickers }, (_, i) => sticker(i)),
      emoji: [gg],
      room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    }),
  });
}
beforeEach(() => {
  calls.length = 0;
  forget('http://s|me', 'stickers');
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useApps.getState().launch('stickers');
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }), conn: 'ok' });
  setRoom(2);
  vi.stubGlobal('URL', Object.assign(URL, { revokeObjectURL: () => {} }));
});
afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null, conn: 'idle' });
});

const png = (name: string, type = 'image/png') => new File(['x'], name, { type });
const choose = (files: File[]) =>
  userEvent.upload(document.querySelector<HTMLInputElement>('[data-library-files]')!, files);
const cards = () => [...document.querySelectorAll<HTMLElement>('.lib-new')];

test('too many for the places left: said, « Ajouter » greyed until the list fits', async () => {
  setRoom(59);
  render(<StickersApp />);
  await choose([png('a.png'), png('b.png'), png('c.gif', 'image/gif')]);
  await waitFor(() => expect(cards()).toHaveLength(3));
  expect(
    cards().every(c => within(c).getByRole('button', { name: 'Sticker' }).getAttribute('aria-pressed') === 'true'),
  ).toBe(true);
  expect(screen.getByText('1 place libre : retire 2 stickers de la liste')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Ajouter les 3' })).toHaveProperty('disabled', true);
  expect(cards()[0]!.textContent).toContain('Gardé en 320 × 220');
  expect(cards()[2]!.textContent).toContain('Gardé en 320 × 220 · animé');
  for (const c of cards().slice(1))
    await userEvent.click(within(c).getByRole('button', { name: 'Ne pas ajouter cette image' }));
  expect(screen.getByText('1 sticker · pour tout le salon')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Ajouter l’image' })).toHaveProperty('disabled', false);
});

test('emoji: a name suggested from the file, free; a name taken blocks; each file added in order', async () => {
  render(<StickersApp />);
  await userEvent.click(screen.getByRole('tab', { name: /^Emoji/ }));
  await choose([png('Ouf Ouf !.png'), png('gg.png'), png('chat.png')]);
  await waitFor(() => expect(cards()).toHaveLength(3));
  const names = () => cards().map(c => within(c).queryByRole<HTMLInputElement>('textbox')?.value);
  expect(names()).toEqual(['ouf_ouf', 'gg_2', 'chat']);
  const field = within(cards()[1]!).getByRole('textbox');
  await userEvent.clear(field);
  await userEvent.type(field, 'gg');
  expect(cards()[1]!.textContent).toContain('« gg » est déjà le nom d’un emoji du salon');
  expect(screen.getByRole('button', { name: 'Ajouter les 3' })).toHaveProperty('disabled', true);
  await userEvent.type(field, 'wp');
  await userEvent.click(within(cards()[2]!).getByRole('button', { name: 'Sticker' }));
  await userEvent.click(within(cards()[2]!).getByRole('checkbox', { name: 'Envoyer aussi dans le chat' }));
  expect(screen.getByText('1 sticker, 2 emoji · pour tout le salon')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter les 3' }));
  await waitFor(() => expect(cards()).toHaveLength(0));
  expect(calls.map(c => c[0])).toEqual(['upload', 'emoji:add', 'upload', 'emoji:add', 'upload', 'sticker:add']);
  expect(calls[1]![1]).toMatchObject({ name: 'ouf_ouf' });
  expect(calls[3]![1]).toMatchObject({ name: 'ggwp' });
  expect(calls[5]![1]).toMatchObject({ send: true });
});

test('a paste on the app brings its images; the connection lost drops the list', async () => {
  render(<StickersApp />);
  const frame = document.querySelector<HTMLElement>('.lib-frame')!;
  fireEvent.paste(frame, { clipboardData: { files: [png('colle.png')], getData: () => '' } });
  await waitFor(() => expect(cards()).toHaveLength(1));
  act(() => useStore.setState({ conn: 'reconnecting' }));
  expect(cards()).toHaveLength(0);
  act(() => useStore.setState({ conn: 'ok' }));
  expect(cards()).toHaveLength(0);
  expect(document.querySelectorAll('.lib-grid .sticker-item')).toHaveLength(2);
});
