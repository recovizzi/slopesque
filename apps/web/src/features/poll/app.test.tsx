// @vitest-environment happy-dom
// The Sondage as a personal app (openspec: add-poll-app, add-personal-apps): the composer, its draft and settings in
// the app's memory — found again by a panel opened again (the app mounted again), forgotten once the app is closed;
// its settings first the room's Sondage settings; without a room, a word instead.
import type { AccountView, MemberView, RoomState } from '@slopesque/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => ({
  request: () => Promise.resolve({ ok: true, value: { id: 1 } }),
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
}));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { PollApp } = await import('./PollApp');

const room = {
  members: [{ id: 'lea', name: 'Léa', hue: 0, presence: 'here', awaySince: null } as MemberView],
  stickers: [],
  emoji: [],
  hostId: 'lea',
  room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
  poll: { seconds: 1800, secret: true } as RoomState['poll'],
} as Partial<RoomState> as RoomState;
beforeEach(() => {
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useStore.setState({ account: { id: 'lea', name: 'Léa' } as AccountView, room });
});
afterEach(() => {
  cleanup();
  useStore.setState({ room: null, account: null });
});

const question = () => document.querySelector<HTMLInputElement>('[data-poll="question"]')!;

test("the draft and the settings kept in the app's memory: found again when mounted again, forgotten once closed", async () => {
  useApps.getState().launch('poll');
  const { unmount } = render(<PollApp />);
  expect(document.querySelector<HTMLSelectElement>('[data-poll="seconds"]')!.value).toBe('1800'); // the room's
  await userEvent.type(question(), 'Où ?');
  await userEvent.click(screen.getByRole('checkbox', { name: 'Résultats secrets' }));
  unmount();
  render(<PollApp />);
  expect(question().value).toBe('Où ?');
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Résultats secrets' }).checked).toBe(false);
  cleanup();
  useApps.getState().askClose('poll');
  useApps.getState().accept();
  render(<PollApp />);
  expect(question().value).toBe('');
});

test('without a room: a word, no composer', () => {
  useStore.setState({ room: null });
  render(<PollApp />);
  expect(screen.getByText('Rejoins un salon pour y envoyer un sondage.')).toBeTruthy();
});
