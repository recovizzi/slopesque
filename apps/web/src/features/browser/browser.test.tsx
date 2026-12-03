// @vitest-environment happy-dom
// The Navigateur (openspec: add-browser-app), outside the extension (no `chrome`: no tracking): its default
// background; an address opened (https:// added; an http one in https, no fallback without the tracking), its pill; a
// text that is no address searched on Google, another scheme refused; the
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
const { BrowserApp, shareBlocked } = await import('./BrowserApp');
const { openInBrowser } = await import('./open');
const { resetBookmarks } = await import('./bookmarks');
const { AddressField } = await import('./AddressField');

beforeEach(() => {
  localStorage.clear();
  resetBookmarks();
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
  // a protected (DRM) title may play: the key systems not refused by the frame's policy (add-sound-player)
  expect(frame()?.getAttribute('allow')).toBe('fullscreen; autoplay; clipboard-write; encrypted-media');
  expect(field().value).toBe('https://fr.wikipedia.org/');
  const pill = () => screen.getByRole('img', { name: /^Connexion/ });
  expect(pill().getAttribute('aria-label')).toBe('Connexion sécurisée (https)');
  expect(pill().textContent).toBe(''); // a lock alone, no text
  expect(pill().classList.contains('ok')).toBe(true);
  await go('http://plain.example'); // in https first; without the tracking, no failure seen: no fallback
  expect(frame()?.getAttribute('src')).toBe('https://plain.example/');
  expect(pill().getAttribute('aria-label')).toBe('Connexion sécurisée (https)');
  unmount();
  render(<BrowserApp />);
  expect(frame()?.getAttribute('src')).toBe('https://plain.example/');
});

test('the pill of a page http: an open lock on red, named', () => {
  const none = () => undefined;
  render(<AddressField address="http://plain.example/" bookmarks={[]} onOpen={() => null} onRemove={none} />);
  const pill = screen.getByRole('img', { name: /^Connexion/ });
  expect(pill.getAttribute('aria-label')).toBe('Connexion non sécurisée (http)');
  expect(pill.getAttribute('title')).toBe('Connexion non sécurisée (http)');
  expect(pill.textContent).toBe('');
  expect(pill.classList.contains('danger')).toBe(true);
});

test('a text that is no address: searched on Google in the frame (igu=1); another scheme refused', async () => {
  render(<BrowserApp />);
  await go('tarot règles');
  expect(frame()?.getAttribute('src')).toBe('https://www.google.com/search?q=tarot+r%C3%A8gles&igu=1');
  expect(field().value).toBe('https://www.google.com/search?q=tarot+r%C3%A8gles&igu=1');
  expect(screen.queryByRole('alert')).toBeNull();
  await go('javascript:alert(1)');
  expect(screen.getByRole('alert').textContent).toBe('Seules les adresses http:// et https:// s’ouvrent ici.');
  expect(frame()?.getAttribute('src')).toBe('https://www.google.com/search?q=tarot+r%C3%A8gles&igu=1');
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
  await userEvent.keyboard('{Enter}'); // the text, not the suggestion: no address, searched
  expect(frame()?.getAttribute('src')).toBe('https://www.google.com/search?q=JEUX&igu=1');
  await userEvent.clear(field());
  await userEvent.type(field(), 'jeux');
  await userEvent.keyboard('{Tab}');
  expect(field().value).toBe('https://jeux.example/regles');
  expect(document.activeElement).toBe(field());
  expect(frame()?.getAttribute('src')).toBe('https://www.google.com/search?q=JEUX&igu=1'); // Tab fills, never opens
  await userEvent.keyboard('{Enter}');
  expect(frame()?.getAttribute('src')).toBe('https://jeux.example/regles');
  await userEvent.click(field());
  await userEvent.click(screen.getAllByRole('button', { name: 'Retirer ce signet' })[0]!);
  expect(options()).toEqual(['https://jeux.example/regles']);
});

test('the pill is the prefix of the field: inside its group, before it', async () => {
  render(<BrowserApp />);
  expect(document.querySelector('.input-addon')).toBeNull();
  await go('fr.wikipedia.org');
  const addon = document.querySelector('.input-addon');
  expect(addon?.nextElementSibling).toBe(field());
  expect(addon?.parentElement?.classList.contains('input-group')).toBe(true);
});

test('Partager blocked without tracking, its reason said; the floating card closed, kept, brought back', async () => {
  render(<BrowserApp />);
  await go('fr.wikipedia.org');
  const share = screen.getByRole('button', { name: 'Partager dans le chat' });
  expect(share.getAttribute('aria-disabled')).toBe('true');
  expect(sent).toEqual([]);
  // no `chrome` here: the tracking is impossible, so the card says so (no « Autoriser le suivi »)
  const card = () => screen.queryByRole('group', { name: 'Suivi de navigation' });
  expect(card()?.textContent).toContain('pas possible ici');
  expect(card()?.closest('.browser-stage')?.contains(frame())).toBe(true); // over the frame's area
  await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(card()).toBeNull();
  expect(document.activeElement).toBe(share);
  await go('autre.example'); // not back at each address
  expect(card()).toBeNull();
  await userEvent.click(share);
  expect(card()).not.toBeNull();
  expect(sent).toEqual([]);
  await userEvent.keyboard('{Escape}');
  expect(card()).toBeNull();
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

test('the bookmark button: a ribbon, pressed (filled) once the address is bookmarked', async () => {
  render(<BrowserApp />);
  await go('jeux.example');
  const button = () => screen.getByRole('button', { name: /signets$/ });
  expect(button().getAttribute('aria-pressed')).toBe('false');
  expect(button().classList.contains('is-marked')).toBe(false);
  await userEvent.click(button());
  expect(button().getAttribute('aria-pressed')).toBe('true');
  expect(button().classList.contains('is-marked')).toBe(true);
});

test('Recharger puts the page address back in the field, what was typed discarded', async () => {
  render(<BrowserApp />);
  await go('jeux.example');
  await userEvent.clear(field());
  await userEvent.type(field(), 'brouillon');
  expect(field().value).toBe('brouillon');
  await userEvent.click(screen.getByRole('button', { name: 'Recharger' }));
  expect(field().value).toBe('https://jeux.example/');
});

test('bookmarks survive the app closing, by hand or after a week; the last address does not', async () => {
  const { unmount } = render(<BrowserApp />);
  await go('jeux.example');
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter aux signets' }));
  unmount();
  const reopen = () => {
    resetBookmarks(); // as a new panel page: read again from the device
    return render(<BrowserApp />);
  };
  // by hand
  useApps.getState().askClose('web');
  useApps.getState().accept();
  let r = reopen();
  expect(frame()).toBeNull();
  expect(screen.getByRole('group', { name: 'Tes signets' }).textContent).toBe('jeux.example');
  r.unmount();
  // after a week without foreground
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    act(() => useApps.getState().launch('web'));
    act(() => useApps.getState().toRoom());
    vi.setSystemTime(new Date('2026-12-09T10:00:00Z'));
    act(() => useApps.getState().sweep());
    expect(useApps.getState().open.map(o => o.id)).toEqual([]);
  } finally {
    vi.useRealTimers();
  }
  r = reopen();
  expect(screen.getByRole('group', { name: 'Tes signets' }).textContent).toBe('jeux.example');
  r.unmount();
});

test('bookmarks left in the app memory by an earlier version are moved once', () => {
  localStorage.setItem('slp-app:web|http://s|me|*|bookmarks', JSON.stringify(['https://vieux.example/']));
  render(<BrowserApp />);
  expect(screen.getByRole('group', { name: 'Tes signets' }).textContent).toBe('vieux.example');
  expect(JSON.parse(localStorage.getItem('slp-bookmarks:http://s|me') ?? 'null')).toEqual(['https://vieux.example/']);
});
