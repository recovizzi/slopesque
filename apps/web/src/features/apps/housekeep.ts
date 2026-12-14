// The apps' housekeeping (openspec add-draw-app, « Entretien des applications », design decision 12): an app that
// declares one (registry.ts `housekeep`: a small chunk of its own) has it run when the apps load — the panel opens,
// the account or the server changes (store.ts load) —, open or not, never awaited: a failure is silent for the player,
// logged once per app, tried again at the next load.
import type { AppId } from './catalog';
import { loaderOf, type HousekeepContext } from './registry';

const logged = new Set<string>();

/** What the apps' housekeeping is given: the scope, and the dot of each app (store.ts `dot`). */
export interface HousekeepAll {
  scope: string;
  dot(id: AppId, on: boolean): void;
}

/** Starts the housekeeping of each app of `ids` that has one; returns when all are done (tests), never failing. */
export function runHousekeeping(ids: readonly AppId[], all: HousekeepAll): Promise<void> {
  const runs = ids.map(id => {
    const work = loaderOf(id).housekeep;
    if (!work) return null;
    return Promise.resolve()
      .then(() => work({ scope: all.scope, dot: on => all.dot(id, on) } satisfies HousekeepContext))
      .catch((e: unknown) => {
        if (logged.has(id)) return;
        logged.add(id);
        console.warn(`The housekeeping of the app ${id} failed`, e);
      });
  });
  return Promise.all(runs).then(() => undefined);
}
