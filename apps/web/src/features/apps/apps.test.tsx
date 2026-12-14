// @vitest-environment happy-dom
// The applications mode (openspec add-personal-apps): the header's bubbles, the launcher, the panes on the stage (an
// app's chunk loaded on its first opening), the confirmations (closing, the 6th), the apps' memory and red dot.
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { memoryKey } from '../../lib/app-memory';
import { appSlot, useAppDot, useAppSlot } from './api';
import { isRecord, isString } from './guards';
import { AppDialogs } from './AppDialogs';
import { AppsStage } from './AppsStage';
import { Launcher } from './Launcher';
import { NO_APPS } from './model';
import { Rail } from './Rail';
import { useApps } from './store';

const SCOPE = 'http://s|me';
const ids = () => useApps.getState().open.map(o => o.id);
const Shell = () => (
  <>
    <Rail roomIcon="chat" roomTip="Salon · Chat" roomCall={null} />
    {useApps(s => s.launcher) && <Launcher />}
    <AppsStage />
    <AppDialogs />
  </>
);

// The first opening of an app loads its chunk, and under a loaded machine its transform alone can outlast a test's
// time: the Sondage's is loaded before the cases, as the browser has it from the network, not inside one.
beforeAll(() => import('../poll/PollApp'), 60_000);
beforeEach(() => {
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load(SCOPE);
});

test('Salon, Applis, then the open apps; the launcher opens an app and closes', async () => {
  const user = userEvent.setup();
  render(<Shell />);
  expect(screen.getByRole('button', { name: 'Salon' }).getAttribute('aria-current')).toBe('true');
  await user.click(screen.getByRole('button', { name: 'Applications' }));
  const launcher = screen.getByRole('dialog', { name: 'Applications' });
  expect(launcher.querySelectorAll('.app-tile')).toHaveLength(10);
  expect(launcher.querySelectorAll('.app-tile:disabled')).toHaveLength(3); // Ma Petite Histoire, Mon ESN, Paroles soon; the Sondage, the Navigateur, Texte riche, Dessin, Paquets de cartes, Stickers et emoji and Propositions ready
  expect(screen.getByRole('button', { name: 'Navigateur' })).toHaveProperty('disabled', false);
  expect(screen.getByRole('button', { name: 'Mon ESN, bientôt' })).toHaveProperty('disabled', true);
  expect(screen.getByRole('button', { name: 'Ma Petite Histoire, bientôt' })).toHaveProperty('disabled', true);
  await user.click(screen.getByRole('button', { name: 'Sondage' }));
  expect(screen.queryByRole('dialog', { name: 'Applications' })).toBeNull();
  expect(ids()).toEqual(['poll']);
  expect(await screen.findByText('Rejoins un salon pour y envoyer un sondage.', {}, { timeout: 5000 })).toBeTruthy(); // its chunk, loaded now (no room here; slow under a full check)
  expect(screen.getByRole('button', { name: 'Sondage' }).getAttribute('aria-current')).toBe('true');
  expect(screen.getByRole('button', { name: 'Salon' }).getAttribute('aria-current')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Salon' }));
  expect(useApps.getState().active).toBeNull();
  expect(document.querySelector<HTMLElement>('.app-pane[data-app="poll"]')?.hidden).toBe(true); // kept, hidden
});

test('Escape closes the launcher, not while a confirmation is asked', async () => {
  const user = userEvent.setup();
  render(<Shell />);
  await user.click(screen.getByRole('button', { name: 'Applications' }));
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog', { name: 'Applications' })).toBeNull();
  act(() => useApps.setState({ launcher: true, ask: { kind: 'close', id: 'poll' } }));
  act(() => useApps.getState().launch('poll'));
  await user.keyboard('{Escape}');
  expect(useApps.getState().ask).toBeNull(); // the window closed first
  expect(useApps.getState().launcher).toBe(false); // opening the Sondage closed the launcher
});

const TEXT_DRAFT = appSlot('poll', 'draft', '', isString);
const OBJECT_DRAFT = appSlot('poll', 'draft', { q: '' }, (v): v is { q: string } => isRecord(v) && isString(v.q));

test('the ✕ asks first; closing the app shown brings the room back and forgets its memory', async () => {
  const user = userEvent.setup();
  act(() => useApps.getState().launch('poll'));
  const memory = renderHook(() => useAppSlot(TEXT_DRAFT));
  act(() => memory.result.current[1]('Où on mange ?'));
  expect(memory.result.current[0]).toBe('Où on mange ?');
  render(<Shell />);
  await user.click(screen.getByRole('button', { name: 'Fermer Sondage' }));
  const dialog = screen.getByRole('alertdialog', { name: 'Fermer « Sondage » ?' });
  expect(dialog.textContent).toContain('Ton brouillon de sondage sera perdu');
  await user.click(screen.getByRole('button', { name: 'Annuler' }));
  expect(ids()).toEqual(['poll']);
  await user.click(screen.getByRole('button', { name: 'Fermer Sondage' }));
  await user.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(ids()).toEqual([]);
  expect(useApps.getState().active).toBeNull();
  expect(memory.result.current[0]).toBe('');
  expect([...Array(localStorage.length).keys()].map(i => localStorage.key(i))).toEqual([`slp-apps:${SCOPE}`]);
});

test('a 6th app: the one opened first closed for it, after the confirmation', async () => {
  const user = userEvent.setup();
  localStorage.setItem('slp-apps-try-soon', '1'); // the development build: « Bientôt » apps open as empty shells
  for (const id of ['poll', 'web', 'text', 'esn', 'decks']) act(() => useApps.getState().launch(id));
  act(() => useApps.getState().launch('poll')); // shown again: at the left, still the oldest opened
  expect(ids()).toEqual(['poll', 'decks', 'esn', 'text', 'web']);
  render(<Shell />);
  act(() => useApps.getState().launch('lyrics'));
  const dialog = screen.getByRole('alertdialog', { name: 'Ouvrir « Paroles » ?' });
  expect(dialog.textContent).toContain('Fermer « Sondage », la plus ancienne, pour ouvrir « Paroles » ?');
  await user.click(screen.getByRole('button', { name: 'Fermer et ouvrir' }));
  expect(ids()).toEqual(['lyrics', 'decks', 'esn', 'text', 'web']);
  expect(useApps.getState().active).toBe('lyrics');
});

test('kept on the device: the open apps and the one shown found again', () => {
  act(() => useApps.getState().launch('poll'));
  act(() => useApps.getState().toRoom());
  useApps.setState({ ...NO_APPS, scope: '' });
  useApps.getState().load(SCOPE);
  expect(ids()).toEqual(['poll']);
  expect(useApps.getState().active).toBeNull();
  useApps.getState().load('http://s|other');
  expect(ids()).toEqual([]); // another account: its own
});

test("an app's red dot: on its bubble while hidden, cleared when it shows", async () => {
  const user = userEvent.setup();
  localStorage.setItem('slp-apps-try-soon', '1');
  act(() => useApps.getState().launch('poll'));
  act(() => useApps.getState().launch('web'));
  const dot = renderHook(() => useAppDot('poll')).result.current;
  act(() => dot());
  render(<Shell />);
  expect(screen.getByRole('button', { name: 'Sondage, nouveauté' })).toBeTruthy();
  act(() => useApps.getState().dot('web', true)); // the app shown: no dot
  expect(useApps.getState().dots.web).toBeUndefined();
  await user.click(screen.getByRole('button', { name: 'Sondage, nouveauté' }));
  expect(useApps.getState().dots.poll).toBeUndefined();
  expect(screen.getByRole('button', { name: 'Sondage' })).toBeTruthy();
});

test('the Salon bubble: its dot and its reason', () => {
  render(<Rail roomIcon="cards" roomTip="Salon · Tarot à 4 : à toi de jouer" roomCall="à toi de jouer" />);
  const salon = screen.getByRole('button', { name: 'Salon, à toi de jouer' });
  expect(salon.dataset.tip).toBe('Salon · Tarot à 4 : à toi de jouer');
  expect(document.querySelector('.app-bubble.room .app-dot')).toBeTruthy();
});

test('an app out of the foreground for a week closes by itself, its memory freed; the one shown stays', async () => {
  const WEEK = 7 * 24 * 60 * 60 * 1000;
  const T0 = 1_000_000;
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(T0);
    useApps.getState().launch('poll');
    useApps.getState().toRoom();
    vi.setSystemTime(T0 + WEEK - 1);
    useApps.getState().sweep();
    expect(ids()).toEqual(['poll']);
    useApps.getState().launch('poll'); // shown again: the week starts over
    useApps.getState().toRoom();
    vi.setSystemTime(T0 + 2 * WEEK - 2);
    useApps.getState().sweep();
    expect(ids()).toEqual(['poll']);
    localStorage.setItem(memoryKey(SCOPE, 'poll', null, 'draft'), '{}');
    vi.setSystemTime(T0 + 2 * WEEK);
    useApps.getState().sweep();
    expect(ids()).toEqual([]);
    expect(localStorage.getItem(memoryKey(SCOPE, 'poll', null, 'draft'))).toBeNull();
    // loaded again a week later: the app kept on the device, never shown since, is closed at load
    useApps.getState().launch('poll');
    useApps.getState().toRoom();
    vi.setSystemTime(T0 + 3 * WEEK);
    useApps.setState({ scope: '' });
    useApps.getState().load(SCOPE);
    expect(ids()).toEqual([]);
    // the one on the stage is in the foreground: a panel left open on it keeps it
    useApps.getState().launch('poll');
    vi.setSystemTime(T0 + 5 * WEEK);
    useApps.getState().sweep();
    expect(ids()).toEqual(['poll']);
  } finally {
    vi.useRealTimers();
  }
});

test('the Sondage keeps its settings and draft while the app stays open, even through a reload', () => {
  useApps.getState().launch('poll');
  const { result } = renderHook(() => useAppSlot(OBJECT_DRAFT));
  act(() => result.current[1]({ q: 'Pizza ?' }));
  cleanup();
  useApps.setState({ ...NO_APPS, scope: '', dots: {} }); // the panel reloads: only the device remembers
  useApps.getState().load(SCOPE);
  expect(ids()).toEqual(['poll']);
  const again = renderHook(() => useAppSlot(OBJECT_DRAFT));
  expect(again.result.current[0]).toEqual({ q: 'Pizza ?' });
});
