// @vitest-environment happy-dom
// The registry's two optional fields (openspec add-draw-app, « Entretien des applications », « Volet replié pour une
// application qui demande de la place »): the housekeeping run when the apps load, the app open or not, its failure
// silent and logged once; the left drawer folded when an app asking for room shows in a narrower panel, not again
// for it once reopened while it is shown, until it closes; the other apps and the room leave it as it was.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppDef } from './registry';

const sweep = vi.fn(() => Promise.resolve());
vi.mock('./registry', async original => {
  const r = await original<typeof import('./registry')>();
  // the Sondage asks for room under 900 px; Mon ESN (« Bientôt », never opened) has a housekeeping
  const apps = r.APPS.map(a =>
    a.id === 'poll' ? { ...a, foldChatBelow: 900 } : a.id === 'esn' ? { ...a, housekeep: sweep } : a,
  );
  return { ...r, APPS: apps, appOf: (id: string) => apps.find(a => a.id === id) };
});

const { runHousekeeping } = await import('./housekeep');
const { useLeftDrawer } = await import('./fold');
const { NO_APPS } = await import('./model');
const { useApps } = await import('./store');

const def = (id: string, housekeep?: () => Promise<void>): AppDef => ({
  id,
  name: id,
  icon: 'vote',
  hue: 0,
  status: 'ready',
  memory: 'device',
  lost: '',
  load: () => Promise.reject(new Error('never loaded')),
  housekeep,
});

beforeEach(() => {
  localStorage.clear();
  sweep.mockClear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
});
afterEach(cleanup);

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

  test('every app’s, never blocking, a failure silent and logged once per app', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const done = vi.fn(() => Promise.resolve());
    const apps = [
      def('a'),
      def('b', () => Promise.reject(new Error('quota'))),
      def('c', () => {
        throw new Error('at once');
      }),
      def('d', done),
    ];
    await runHousekeeping(apps);
    await runHousekeeping(apps);
    expect(done).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.map(c => c[0]).sort()).toEqual([
      'The housekeeping of the app b failed',
      'The housekeeping of the app c failed',
    ]);
    warn.mockRestore();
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
