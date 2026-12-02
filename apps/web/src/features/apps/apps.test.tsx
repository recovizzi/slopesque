// @vitest-environment happy-dom
// The applications mode (openspec add-personal-apps): the header's bubbles, the launcher, the panes on the stage (an
// app's chunk loaded on its first opening), the confirmations (closing, the 6th), the apps' memory and red dot.
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { useAppDot, useAppMemory } from './api';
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

beforeEach(() => {
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load(SCOPE);
});
afterEach(cleanup);

test('Salon, Applis, then the open apps; the launcher opens an app and closes', async () => {
  const user = userEvent.setup();
  render(<Shell />);
  expect(screen.getByRole('button', { name: 'Salon' }).getAttribute('aria-current')).toBe('true');
  await user.click(screen.getByRole('button', { name: 'Applications' }));
  const launcher = screen.getByRole('dialog', { name: 'Applications' });
  expect(launcher.querySelectorAll('.app-tile')).toHaveLength(8);
  expect(launcher.querySelectorAll('.app-tile:disabled')).toHaveLength(6); // the Sondage and the Navigateur ready
  expect(screen.getByRole('button', { name: 'Navigateur' })).toHaveProperty('disabled', false);
  expect(screen.getByRole('button', { name: 'Dessin, bientôt' })).toHaveProperty('disabled', true);
  await user.click(screen.getByRole('button', { name: 'Sondage' }));
  expect(screen.queryByRole('dialog', { name: 'Applications' })).toBeNull();
  expect(ids()).toEqual(['poll']);
  expect(await screen.findByText('Rejoins un salon pour y envoyer un sondage.')).toBeTruthy(); // its chunk, loaded now (no room here)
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

test('the ✕ asks first; closing the app shown brings the room back and forgets its memory', async () => {
  const user = userEvent.setup();
  act(() => useApps.getState().launch('poll'));
  const memory = renderHook(() => useAppMemory('poll', 'draft', ''));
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
  for (const id of ['poll', 'web', 'text', 'draw', 'decks']) act(() => useApps.getState().launch(id));
  act(() => useApps.getState().launch('poll')); // shown again: at the left, still the oldest opened
  expect(ids()).toEqual(['poll', 'decks', 'draw', 'text', 'web']);
  render(<Shell />);
  act(() => useApps.getState().launch('lyrics'));
  const dialog = screen.getByRole('alertdialog', { name: 'Ouvrir « Paroles » ?' });
  expect(dialog.textContent).toContain('Fermer « Sondage », la plus ancienne, pour ouvrir « Paroles » ?');
  await user.click(screen.getByRole('button', { name: 'Fermer et ouvrir' }));
  expect(ids()).toEqual(['lyrics', 'decks', 'draw', 'text', 'web']);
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
