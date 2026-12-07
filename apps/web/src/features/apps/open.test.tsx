// @vitest-environment happy-dom
// Opening an app with a request (openspec add-draw-app, « API des applications »): the request waits in memory until
// the app takes it at its mount (once, even under StrictMode), or is taken at once by the app mounted (hidden too); the
// last one wins; it is dropped when the 6th's confirmation is cancelled and when the app closes; typed per app.
import { render } from '@testing-library/react';
import { act, StrictMode } from 'react';
import { afterEach, beforeEach, expect, expectTypeOf, test, vi } from 'vitest';
import type { OpenRequest } from '../browser/open';
import type { LibraryRequest } from '../stickers/open';
import type { AppId } from './catalog';
import { NO_APPS } from './model';
import { openApp, useAppRequest, type AppRequests } from './open';
import { useApps } from './store';

const web = (url: string): OpenRequest => ({ url, fallback: null });

function Web({ take }: { take: (r: OpenRequest) => void }) {
  useAppRequest('web', take);
  return null;
}
function Stickers({ take }: { take: (r: LibraryRequest) => void }) {
  useAppRequest('stickers', take);
  return null;
}

beforeEach(() => {
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: true });
  useApps.getState().load('http://s|me');
});
afterEach(() => {
  for (const o of useApps.getState().open) {
    useApps.getState().askClose(o.id);
    useApps.getState().accept();
  }
});

test('a request for an app not mounted waits, then is taken once at its mount (StrictMode too)', () => {
  const take = vi.fn();
  openApp('web', web('https://a.example/'));
  expect(useApps.getState()).toMatchObject({ active: 'web', launcher: false });
  render(
    <StrictMode>
      <Web take={take} />
    </StrictMode>,
  );
  expect(take.mock.calls).toEqual([[web('https://a.example/')]]);
});

test('the app mounted, even hidden, takes a new request at once; it is shown', () => {
  const take = vi.fn();
  openApp('web');
  render(<Web take={take} />);
  expect(take).not.toHaveBeenCalled(); // opened without a request
  act(() => useApps.getState().toRoom());
  act(() => openApp('web', web('https://b.example/')));
  expect(take.mock.calls).toEqual([[web('https://b.example/')]]);
  expect(useApps.getState().active).toBe('web');
});

test('one request per app: the last one wins', () => {
  const take = vi.fn();
  openApp('web', web('https://a.example/'));
  openApp('web', web('https://b.example/'));
  render(<Web take={take} />);
  expect(take.mock.calls).toEqual([[web('https://b.example/')]]);
});

const fiveOpen = () => {
  localStorage.setItem('slp-apps-try-soon', '1'); // the « Bientôt » apps open as empty shells
  for (const id of ['poll', 'web', 'text', 'esn', 'decks'] as const) openApp(id);
};

test('the 6th: the request waits for the answer, taken once the app is opened', () => {
  fiveOpen();
  const take = vi.fn();
  openApp('stickers', { tab: 'emoji' });
  expect(useApps.getState().ask).toMatchObject({ kind: 'sixth', id: 'stickers' });
  useApps.getState().accept();
  render(<Stickers take={take} />);
  expect(take.mock.calls).toEqual([[{ tab: 'emoji' }]]);
});

test('the 6th cancelled: the request dropped', () => {
  fiveOpen();
  const take = vi.fn();
  openApp('stickers', { tab: 'emoji' });
  useApps.getState().cancel();
  openApp('stickers'); // opened again, without a request
  useApps.getState().accept();
  render(<Stickers take={take} />);
  expect(take).not.toHaveBeenCalled();
});

test('the app closed before taking it: the request dropped', () => {
  const take = vi.fn();
  openApp('web', web('https://a.example/'));
  useApps.getState().askClose('web');
  useApps.getState().accept();
  openApp('web');
  render(<Web take={take} />);
  expect(take).not.toHaveBeenCalled();
});

test('typed: each app its own request', () => {
  const never = () => {
    // @ts-expect-error -- the Navigateur takes an address and its fallback
    openApp('web', { tab: 'emoji' });
    // @ts-expect-error -- Stickers et emoji take a tab
    openApp('stickers', { tab: 'gif' });
  };
  expect(typeof never).toBe('function');
});

test('only an app of the catalogue declares a request', () => {
  expectTypeOf<keyof AppRequests>().toExtend<AppId>();
});
