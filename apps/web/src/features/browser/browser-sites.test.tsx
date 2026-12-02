// @vitest-environment happy-dom
// The Navigateur in the extension (a fake `chrome`: its permissions, its tab, webNavigation's events, the session
// rules): the tracking asked alone, then the card of the access to every site (« Fermer » kept); a refused page — its
// card, « Afficher quand même » asking the access then opening it again, and without it once given; an http address
// opened in https first, then in http, then the card saying both failed. The failure card's variants. Précédent and
// Suivant with the tracking: a link stacked, a replacement not, the tab's own Back followed, a link's failure stacked.
import type { AccountView, RoomState } from '@slopesque/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { act } from 'react';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => ({ request: () => Promise.resolve({ ok: true, value: null }) }));
type Listener = (d: Record<string, unknown>) => void;
const event = () => {
  const ls = new Set<Listener>();
  return {
    addListener: (l: Listener) => void ls.add(l),
    removeListener: (l: Listener) => void ls.delete(l),
    fire: (d: Record<string, unknown> = {}) => ls.forEach(l => l(d)),
  };
};
const given = { track: false, sites: false },
  answers = { track: false, sites: true };
const request = vi.fn((p: chrome.permissions.Permissions) => {
  const kind = p.origins ? 'sites' : 'track';
  given[kind] = answers[kind];
  return Promise.resolve(answers[kind]);
});
const added = event(),
  updateSessionRules = vi.fn(() => Promise.resolve());
const nav = { onBeforeNavigate: event(), onCommitted: event(), onHistoryStateUpdated: event() };
const failed = event();
vi.stubGlobal('chrome', {
  permissions: {
    contains: (p: chrome.permissions.Permissions) => Promise.resolve(p.origins ? given.sites : given.track),
    request,
    onAdded: added,
    onRemoved: event(),
  },
  runtime: { getURL: (p: string) => `chrome-extension://abcdefgh/${p}` },
  tabs: { getCurrent: () => Promise.resolve({ id: 7 }) },
  storage: { local: { set: () => Promise.resolve(), remove: () => Promise.resolve() } },
  declarativeNetRequest: { updateSessionRules },
  webNavigation: { ...nav, onReferenceFragmentUpdated: event(), onErrorOccurred: failed },
});
afterAll(() => void vi.unstubAllGlobals());

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { BrowserApp } = await import('./BrowserApp');
const { BrowserFailure } = await import('./BrowserParts');

const flush = () => act(() => new Promise(r => setTimeout(r, 0)));
let frameId = 10;
/** The site's frame fails to load `url` (a new frame: its first event names it). */
const fail = (url: string, error: string) =>
  act(() => {
    const d = { tabId: 7, frameId: ++frameId, parentFrameId: 1, url };
    nav.onBeforeNavigate.fire(d);
    failed.fire({ ...d, error });
  });
const field = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Adresse du site' });
const src = () => document.querySelector('iframe.browser-frame')?.getAttribute('src') ?? null;
const sitesCard = () => screen.queryByRole('group', { name: 'Sites qui refusent l’affichage' });
const go = async (text: string) => {
  await userEvent.clear(field());
  await userEvent.type(field(), `${text}{Enter}`);
  await flush();
};

beforeEach(() => {
  localStorage.clear();
  request.mockClear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: { room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 } } as RoomState,
  });
});
afterEach(() => {
  cleanup();
  useApps.getState().askClose('web');
  useApps.getState().accept();
});

test('the tracking asked alone; once answered (refused), the card of the access to every site; « Fermer » kept', async () => {
  render(<BrowserApp />);
  await flush();
  await go('site.example');
  expect(request.mock.calls.map(c => c[0])).toEqual([{ permissions: ['webNavigation'] }]);
  expect(screen.getByRole('group', { name: 'Suivi de navigation' })).toBeTruthy(); // refused: its card
  expect(sitesCard()?.textContent).toContain('Lire et modifier toutes vos données sur tous les sites');
  expect(sitesCard()?.closest('.browser-notices')?.childElementCount).toBe(2); // both, one above the other
  expect(document.activeElement).toBe(field()); // shown on its own: the focus not taken
  await userEvent.click(sitesCard()!.querySelector('button')!); // « Fermer »
  expect(sitesCard()).toBeNull();
  expect(document.activeElement).toBe(field());
  await go('autre.example');
  expect(sitesCard()).toBeNull(); // not back on its own
});

test('a refused page: its card, the access offered; « Afficher quand même » asks it, the page opened again', async () => {
  given.track = true;
  act(() => added.fire());
  render(<BrowserApp />);
  await flush();
  await go('refuse.example');
  expect(request).not.toHaveBeenCalled(); // the tracking given: nothing asked
  expect(sitesCard()).toBeNull(); // not before a refusal
  fail('https://refuse.example/', 'net::ERR_BLOCKED_BY_RESPONSE');
  expect(src()).toBe('http://refuse.example/'); // https refused: http tried…
  fail('http://refuse.example/', 'net::ERR_ABORTED'); // …blocked under https: the https refusal shown
  expect(screen.getByRole('heading', { name: 'Ce site refuse d’être affiché ici' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Ouvrir dans un nouvel onglet' }).getAttribute('href')).toBe(
    'https://refuse.example/',
  );
  expect(field().value).toBe('https://refuse.example/'); // the address refused, not the http one tried
  expect(sitesCard()).toBeTruthy(); // the first refusal: the access offered
  await userEvent.click(screen.getByRole('button', { name: 'Afficher quand même' }));
  await flush();
  expect(request).toHaveBeenLastCalledWith({ origins: ['https://*/*', 'http://*/*'] });
  expect(updateSessionRules).toHaveBeenCalledWith(expect.objectContaining({ removeRuleIds: [7] }));
  expect(src()).toBe('https://refuse.example/'); // opened again, the rule in place
  expect(sitesCard()).toBeNull(); // given: no card
  fail('https://refuse.example/', 'net::ERR_BLOCKED_BY_RESPONSE'); // still refused: opened again once
  expect(src()).toBe('https://refuse.example/');
  fail('https://refuse.example/', 'net::ERR_BLOCKED_BY_RESPONSE');
  fail('http://refuse.example/', 'net::ERR_ABORTED');
  expect(screen.queryByRole('button', { name: 'Afficher quand même' })).toBeNull();
  expect(screen.getByText(/même avec l’accès à tous les sites/)).toBeTruthy();
});

test('an http address: https first, then http, then the card saying both failed', async () => {
  given.sites = false;
  act(() => added.fire());
  render(<BrowserApp />);
  await flush();
  await go('http://old.example/a');
  expect(src()).toBe('https://old.example/a');
  fail('https://old.example/a', 'net::ERR_NAME_NOT_RESOLVED');
  expect(src()).toBe('http://old.example/a');
  fail('http://old.example/a', 'net::ERR_ABORTED');
  expect(screen.getByRole('heading', { name: /^Une page http ne s’affiche pas ici/ })).toBeTruthy();
  expect(screen.getByText(/sa version sécurisée \(https\) n’a pas répondu/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Ouvrir dans un nouvel onglet' }).getAttribute('href')).toBe(
    'http://old.example/a',
  );
  await go('https://secure.example/'); // typed in https: no fallback
  fail('https://secure.example/', 'net::ERR_CONNECTION_REFUSED');
  expect(screen.getByRole('heading', { name: 'Ce site ne s’est pas chargé' })).toBeTruthy();
});

test('the failure card: « Afficher quand même » only for a refusal while the access can be asked', async () => {
  const onBypass = vi.fn(),
    none = () => undefined;
  const refused = { kind: 'refused' as const, url: 'https://a.fr/', detail: '', httpsFailed: false };
  const { rerender } = render(<BrowserFailure failure={refused} bypassOn={false} onRetry={none} onBypass={onBypass} />);
  await userEvent.click(screen.getByRole('button', { name: 'Afficher quand même' }));
  expect(onBypass).toHaveBeenCalledOnce();
  rerender(<BrowserFailure failure={refused} bypassOn onRetry={none} onBypass={onBypass} />);
  expect(screen.queryByRole('button', { name: 'Afficher quand même' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Ouvrir dans un nouvel onglet' }).className).not.toContain('ghost'); // the primary action
  rerender(
    <BrowserFailure failure={{ ...refused, kind: 'mixed' }} bypassOn={false} onRetry={none} onBypass={onBypass} />,
  );
  expect(screen.queryByRole('button', { name: 'Afficher quand même' })).toBeNull();
  rerender(
    <BrowserFailure
      failure={{ kind: 'failed', url: 'http://a.fr/', detail: 'net::ERR_TIMED_OUT', httpsFailed: true }}
      bypassOn={false}
      onRetry={none}
    />,
  );
  expect(screen.getByText(/n’a répondu ni en https ni en http \(net::ERR_TIMED_OUT\)/)).toBeTruthy();
});

test('Précédent and Suivant with the tracking: a link stacked, a replacement not, the tab’s own Back followed', async () => {
  given.track = true;
  given.sites = false;
  act(() => added.fire());
  render(<BrowserApp />);
  await flush();
  const usable = () =>
    ['Précédent', 'Suivant'].map(n => screen.getByRole('button', { name: n }).getAttribute('aria-disabled') !== 'true');
  const on = { tabId: 7, frameId: ++frameId, parentFrameId: 1 };
  const commit = (url: string, transitionType: string, ev: 'onCommitted' | 'onHistoryStateUpdated' = 'onCommitted') =>
    act(() => nav[ev].fire({ ...on, url, transitionType, transitionQualifiers: [] }));
  await go('a.example');
  act(() => nav.onBeforeNavigate.fire({ ...on, url: 'https://a.example/' }));
  commit('https://a.example/accueil', 'auto_subframe'); // its own load, redirected by the server: replaced
  expect([field().value, ...usable()]).toEqual(['https://a.example/accueil', false, false]);
  commit('https://a.example/page-2', 'manual_subframe'); // a link: a new entry
  expect([field().value, ...usable()]).toEqual(['https://a.example/page-2', true, false]);
  commit('https://a.example/page-3', 'auto_subframe', 'onHistoryStateUpdated'); // replaceState: replaced
  commit('https://a.example/accueil', 'auto_subframe'); // the tab's own Back: a move, the frame not made again
  expect([field().value, src(), ...usable()]).toEqual(['https://a.example/accueil', 'https://a.example/', false, true]);
  await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
  expect([src(), ...usable()]).toEqual(['https://a.example/page-3', true, false]);
  // a link of that page failing: its card, a new entry
  const next = { tabId: 7, frameId: ++frameId, parentFrameId: 1 };
  act(() => nav.onBeforeNavigate.fire({ ...next, url: 'https://a.example/page-3' }));
  act(() => nav.onCommitted.fire({ ...next, url: 'https://a.example/page-3', transitionType: 'auto_subframe' }));
  act(() => nav.onBeforeNavigate.fire({ ...next, url: 'https://ailleurs.example/' }));
  act(() => failed.fire({ ...next, url: 'https://ailleurs.example/', error: 'net::ERR_NAME_NOT_RESOLVED' }));
  expect(screen.getByRole('heading', { name: 'Ce site ne s’est pas chargé' })).toBeTruthy();
  expect([field().value, ...usable()]).toEqual(['https://ailleurs.example/', true, false]);
  await userEvent.click(screen.getByRole('button', { name: 'Précédent' }));
  expect([src(), ...usable()]).toEqual(['https://a.example/page-3', true, true]);
});
