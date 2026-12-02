// @vitest-environment happy-dom
// The Navigateur (openspec: add-browser-app), outside the extension (no `chrome`: no tracking): its default
// background; an address opened (https:// added), its pill; a text that is no address refused, no search; the
// bookmarks — toggled, as suggestions filtered as typed, Tab applies one and Entrée never does, ✕ removes one; the
// last address found again when mounted again; Partager blocked with its reason; an address asked from elsewhere.
import type { AccountView, RoomState } from '@slopesque/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const sent: unknown[] = [];
vi.mock('../../app/net', () => ({
  request: (ev: string, body: unknown) => (sent.push({ ev, body }), Promise.resolve({ ok: true, value: null })),
}));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { BrowserApp, NO_TRACKING, shareBlocked } = await import('./BrowserApp');
const { openInBrowser } = await import('./open');

beforeEach(() => {
  localStorage.clear();
  sent.length = 0;
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: { room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 } } as RoomState,
  });
});
afterEach(() => {
  cleanup();
  useApps.getState().askClose('web'); // closed: its memory forgotten
  useApps.getState().accept();
  useStore.setState({ room: null, account: null });
});

const field = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Adresse du site' });
const frame = () => document.querySelector<HTMLIFrameElement>('iframe.browser-frame');
const go = async (text: string) => {
  await userEvent.clear(field());
  await userEvent.type(field(), `${text}{Enter}`);
};

test('the default background, then an address opened: https:// added, its pill, kept for the next mount', async () => {
  const { unmount } = render(<BrowserApp />);
  expect(screen.getByRole('heading', { name: 'Ouvre un site' })).toBeTruthy();
  expect(frame()).toBeNull();
  await go('fr.wikipedia.org');
  expect(frame()?.getAttribute('src')).toBe('https://fr.wikipedia.org/');
  expect(frame()?.getAttribute('sandbox')).not.toContain('allow-top-navigation');
  expect(field().value).toBe('https://fr.wikipedia.org/');
  expect(document.querySelector('.browser-pill')?.textContent).toBe('https');
  expect(document.querySelector('.browser-pill')?.classList.contains('ok')).toBe(true);
  await go('http://plain.example');
  expect(document.querySelector('.browser-pill')?.textContent).toBe('http');
  expect(document.querySelector('.browser-pill')?.classList.contains('neutral')).toBe(true);
  unmount();
  render(<BrowserApp />);
  expect(frame()?.getAttribute('src')).toBe('http://plain.example/');
});

test('a text that is no address: said, nothing searched, the page unchanged', async () => {
  render(<BrowserApp />);
  await go('tarot règles');
  expect(screen.getByRole('alert').textContent).toBe(
    "« tarot règles » n'est pas une adresse (ex. fr.wikipedia.org). La recherche n'est pas disponible pour l'instant.",
  );
  expect(frame()).toBeNull();
});

test('bookmarks: toggled; suggestions on focus, filtered as typed; Tab applies, Entrée never; ✕ removes', async () => {
  render(<BrowserApp />);
  await go('jeux.example/regles');
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter aux signets' }));
  expect(screen.getByRole('button', { name: 'Retirer des signets' }).getAttribute('aria-pressed')).toBe('true');
  await go('autre.example');
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter aux signets' }));
  await userEvent.click(field());
  const options = () => screen.queryAllByRole('option').map(o => o.textContent);
  expect(options()).toEqual(['https://autre.example/', 'https://jeux.example/regles']);
  await userEvent.clear(field());
  await userEvent.type(field(), 'JEUX');
  expect(options()).toEqual(['https://jeux.example/regles']);
  await userEvent.keyboard('{Enter}'); // the text, not the suggestion: no address
  expect(screen.getByRole('alert').textContent).toMatch(/^« JEUX » n'est pas une adresse/);
  expect(frame()?.getAttribute('src')).toBe('https://autre.example/');
  await userEvent.clear(field());
  await userEvent.type(field(), 'jeux');
  await userEvent.keyboard('{Tab}');
  expect(field().value).toBe('https://jeux.example/regles');
  expect(document.activeElement).toBe(field());
  expect(frame()?.getAttribute('src')).toBe('https://autre.example/'); // Tab fills, never opens
  await userEvent.keyboard('{Enter}');
  expect(frame()?.getAttribute('src')).toBe('https://jeux.example/regles');
  await userEvent.click(field());
  await userEvent.click(screen.getAllByRole('button', { name: 'Retirer ce signet' })[0]!);
  expect(options()).toEqual(['https://jeux.example/regles']);
});

test('Partager blocked without tracking, its reason said; the reasons in order', async () => {
  render(<BrowserApp />);
  await go('fr.wikipedia.org');
  const share = screen.getByRole('button', { name: 'Partager dans le chat' });
  expect(share.getAttribute('aria-disabled')).toBe('true');
  await userEvent.click(share);
  expect(screen.getByRole('alert').textContent).toBe(NO_TRACKING);
  expect(sent).toEqual([]);
  expect(shareBlocked('on', false, 'https://a.fr/', false)).toBe('Rejoins un salon pour partager une adresse.');
  expect(shareBlocked('on', true, null, false)).toBe('Ouvre un site pour partager son adresse.');
  expect(shareBlocked('on', true, 'https://a.fr/', true)).toBe('Ouvre un site pour partager son adresse.');
  expect(shareBlocked('on', true, 'https://a.fr/', false)).toBeNull();
});

test('an address asked from elsewhere (a chat link): the app opened on it, or the one open takes it', () => {
  openInBrowser('https://lien.example/page');
  expect(useApps.getState().active).toBe('web');
  render(<BrowserApp />);
  expect(frame()?.getAttribute('src')).toBe('https://lien.example/page');
  act(() => openInBrowser('https://autre.example/'));
  expect(frame()?.getAttribute('src')).toBe('https://autre.example/');
});
