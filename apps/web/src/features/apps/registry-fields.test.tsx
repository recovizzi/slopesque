// @vitest-environment happy-dom
// The registry's two optional fields (openspec add-draw-app, « Entretien des applications », « Volet replié pour une
// application qui demande de la place »): the housekeeping run when the apps load, the app open or not, its failure
// silent and logged once; the left drawer folded when an app asking for room shows in a narrower panel, not again
// for it once reopened while it is shown, until it closes; the other apps and the room leave it as it was.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppId } from './catalog';
import type { HousekeepContext } from './registry';

const sweep = vi.fn(() => Promise.resolve());
// the housekeeping each app has, set by the tests; Mon ESN (« Bientôt », never opened) has one
const housekeeping: Partial<Record<AppId, (ctx: HousekeepContext) => Promise<void>>> = {};
vi.mock('./catalog', async original => {
  const c = await original<typeof import('./catalog')>();
  // the Sondage asks for room under 900 px
  const apps = c.APPS.map(a => (a.id === 'poll' ? { ...a, foldChatBelow: 900 } : a));
  return { ...c, APPS: apps, findApp: (id: string) => apps.find(a => a.id === id) };
});
vi.mock('./registry', async original => {
  const r = await original<typeof import('./registry')>();
  return { ...r, loaderOf: (id: AppId) => ({ ...r.loaderOf(id), housekeep: housekeeping[id] }) };
});

const { runHousekeeping } = await import('./housekeep');
const { useLeftDrawer } = await import('./fold');
const { NO_APPS } = await import('./model');
const { useApps } = await import('./store');

beforeEach(() => {
  localStorage.clear();
  sweep.mockClear();
  for (const id of Object.keys(housekeeping)) delete housekeeping[id as AppId];
  housekeeping.esn = sweep;
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
});

describe('housekeeping', () => {
  test('run when the apps load (a scope known), for an app never opened; again for another account', async () => {
    const tick = () => new Promise(r => setTimeout(r));
    useApps.getState().load('');
    await tick();
    expect(sweep).not.toHaveBeenCalled(); // the account not known yet
    useApps.getState().load('http://s|me');
    await tick();
    expect(sweep).toHaveBeenCalledTimes(1);
    expect(useApps.getState().open).toEqual([]);
    useApps.getState().load('http://s|me'); // the same: nothing loaded again
    useApps.getState().load('http://s|other');
    await tick();
    expect(sweep).toHaveBeenCalledTimes(2);
  });

  test('one still running when the account changes sets no dot for the new one', async () => {
    const tick = () => new Promise(r => setTimeout(r));
    const verdicts = new Map<string, () => void>();
    housekeeping.poll = ctx => {
      verdicts.set(ctx.scope, () => ctx.dot(true));
      return Promise.resolve();
    };
    const apps = useApps.getState();
    apps.load('http://s|me');
    await tick();
    apps.load('http://s|other');
    await tick();
    act(() => useApps.getState().launch('poll'));
    act(() => useApps.getState().toRoom());
    verdicts.get('http://s|me')?.();
    expect(useApps.getState().dots).toEqual({});
    verdicts.get('http://s|other')?.();
    expect(useApps.getState().dots).toEqual({ poll: true });
  });

  test('every app’s, never blocking, a failure silent and logged once per app', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const done = vi.fn(() => Promise.resolve());
    housekeeping.web = () => Promise.reject(new Error('quota'));
    housekeeping.text = () => {
      throw new Error('at once');
    };
    housekeeping.decks = done;
    const apps = ['poll', 'web', 'text', 'decks'] as const; // the Sondage has none
    const all = { scope: 'http://s|me', dot: () => {} };
    await runHousekeeping(apps, all);
    await runHousekeeping(apps, all);
    expect(done).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.map(c => c[0]).sort()).toEqual([
      'The housekeeping of the app text failed',
      'The housekeeping of the app web failed',
    ]);
    warn.mockRestore();
  });

  test('given the scope and its own app’s dot', async () => {
    const dot = vi.fn();
    housekeeping.poll = ctx => {
      ctx.dot(ctx.scope === 'http://s|me');
      return Promise.resolve();
    };
    await runHousekeeping(['poll', 'web'], { scope: 'http://s|me', dot });
    expect(dot.mock.calls).toEqual([['poll', true]]);
  });
});

describe('the drawer folded for an app asking for room', () => {
  const panel = (width: number) => {
    window.innerWidth = width;
  };
  beforeEach(() => useApps.getState().load('http://s|me'));
  afterEach(() => panel(1024));
  const drawer = () => {
    const h = renderHook(() => useLeftDrawer(useApps(s => s.active)));

    return { open: () => h.result.current[0], set: (on: boolean) => act(() => h.result.current[1](on)) };
  };

  test('780 px: folded as it shows; reopened by hand, it stays open for it, the room left alone', () => {
    panel(780);
    const d = drawer();
    expect(d.open()).toBe(true);
    act(() => useApps.getState().launch('poll'));
    expect(d.open()).toBe(false);
    d.set(true); // reopened while the Sondage is shown
    act(() => useApps.getState().toRoom());
    expect(d.open()).toBe(true);
    act(() => useApps.getState().launch('poll'));
    expect(d.open()).toBe(true); // not folded again for it
    // closed, opened again: a new opening, folded again
    act(() => {
      useApps.getState().askClose('poll');
      useApps.getState().accept();
    });
    act(() => useApps.getState().launch('poll'));
    expect(d.open()).toBe(false);
  });

  test('reopened in the room only: folded again when it shows', () => {
    panel(780);
    const d = drawer();
    act(() => useApps.getState().launch('poll'));
    act(() => useApps.getState().toRoom());
    d.set(true);
    act(() => useApps.getState().launch('poll'));
    expect(d.open()).toBe(false);
  });

  test('a wide panel, or an app asking nothing: the drawer as it was', () => {
    panel(1000);
    const d = drawer();
    act(() => useApps.getState().launch('poll'));
    expect(d.open()).toBe(true);
    panel(780);
    act(() => useApps.getState().launch('web'));
    expect(d.open()).toBe(true);
  });
});
