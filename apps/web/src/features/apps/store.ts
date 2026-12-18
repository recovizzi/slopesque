// The applications mode's state (openspec add-personal-apps): the open apps and the one shown (model.ts), kept on the
// device per server and account (lib/app-memory.ts); the launcher open; the apps' red dots (api.ts, useAppDot); the
// confirmation asked (closing an app, or the oldest one to open a 6th). Apart from the room's store: the room never
// depends on it.
import { create } from 'zustand';
import { loadOpenApps, saveOpenApps } from '../../lib/app-memory';
import { runHousekeeping } from './housekeep';
import { forget } from './memory';
import { close, idle, NO_APPS, opening, restore, show, toRoom, type AppsState } from './model';
import { APPS, openable } from './catalog';

export type AppsAsk = { kind: 'close'; id: string } | { kind: 'sixth'; id: string; oldest: string };

interface AppsStore extends AppsState {
  /** Whose apps (lib/app-memory.ts appsScope; '' before the account is known). */
  scope: string;
  launcher: boolean;
  dots: Readonly<Record<string, true>>;
  ask: AppsAsk | null;
  /** The apps kept for `scope`, opened again (the panel opens, the account or the server changes); each app's
   *  housekeeping started (housekeep.ts). */
  load(scope: string): void;
  /** Show `id`: moved to the left, or opened — after a confirmation when 5 are open. Closes the launcher. */
  launch(id: string): void;
  /** Closes the open apps left out of the foreground for a week (memory freed, no confirmation); the one shown
   *  counts as in the foreground. Run when the apps are loaded and now and then. */
  sweep(now?: number): void;
  /** Back to the room's activity (the apps stay open). */
  toRoom(): void;
  setLauncher(open: boolean): void;
  /** The ✕ of a bubble: asks first. */
  askClose(id: string): void;
  /** The confirmation accepted: the app closed (its memory freed), or the oldest closed and the new one opened. */
  accept(): void;
  cancel(): void;
  /** An app's red dot, set or cleared (never on the app shown). */
  dot(id: string, on: boolean): void;
}

const undot = (dots: Readonly<Record<string, true>>, id: string | null) => {
  if (!id || !dots[id]) return dots;
  const next = { ...dots };
  delete next[id];
  return next;
};

export const useApps = create<AppsStore>((set, get) => {
  /** A new state of the open apps: kept on the device; the app shown loses its dot. */
  const commit = (next: AppsState, more: Partial<AppsStore> = {}) => {
    const { scope, dots } = get();
    set({ ...next, dots: undot(dots, next.active), ...more });
    if (scope) saveOpenApps(scope, { open: next.open, active: next.active });
  };
  const closeApp = (id: string, more: Partial<AppsStore> = {}) => {
    const s = get();
    commit(close(s, id), { dots: undot(s.dots, id), ...more });
    if (s.scope) forget(s.scope, id);
  };
  return {
    ...NO_APPS,
    scope: '',
    launcher: false,
    dots: {},
    ask: null,
    load: scope => {
      if (scope === get().scope) return;
      set({ ...restore(scope ? loadOpenApps(scope) : null, openable), scope, dots: {}, ask: null, launcher: false });
      get().sweep();
      if (scope)
        void runHousekeeping(
          APPS.map(a => a.id),
          {
            scope,
            // a verdict that comes after the scope changed is the old account's: no dot in the new one
            dot: (id, on) => {
              if (get().scope === scope) get().dot(id, on);
            },
          },
        );
    },
    launch: id => {
      if (!openable(id)) return;
      const s = get(),
        o = opening(s, id);
      if (o.kind === 'full') set({ ask: { kind: 'sixth', id, oldest: o.oldest } });
      else commit(show(s, id, Date.now()), { launcher: false });
    },
    sweep: (now = Date.now()) => {
      const s = get();
      // the app shown is in the foreground: a panel left open on it keeps it
      let next: AppsState = { ...s, open: s.open.map(o => (o.id === s.active ? { ...o, seen: now } : o)) };
      const gone = idle(next, now);
      for (const id of gone) next = close(next, id);
      const dots = gone.reduce((d, id) => undot(d, id), s.dots);
      commit(next, gone.length ? { dots, ask: null } : {});
      if (s.scope) for (const id of gone) forget(s.scope, id);
    },
    toRoom: () => commit(toRoom(get(), Date.now()), { launcher: false }),
    setLauncher: launcher => set({ launcher }),
    askClose: id => set({ ask: { kind: 'close', id } }),
    accept: () => {
      const ask = get().ask;
      if (!ask) return;
      // the question cleared with its answer, never before: no state where the app asked for is neither open nor
      // asked (its request waiting meanwhile: open.ts)
      if (ask.kind === 'close') return closeApp(ask.id, { ask: null });
      closeApp(ask.oldest);
      commit(show(get(), ask.id, Date.now()), { launcher: false, ask: null });
    },
    cancel: () => set({ ask: null }),
    dot: (id, on) => {
      const { dots, active, open } = get();
      if (on && (id === active || !open.some(o => o.id === id))) return;
      if (on && !dots[id]) set({ dots: { ...dots, [id]: true } });
      else if (!on) set({ dots: undot(dots, id) });
    },
  };
});
