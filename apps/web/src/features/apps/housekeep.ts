// The apps' housekeeping (openspec add-draw-app, « Entretien des applications », design decision 12): an app that
// declares one (registry.ts `housekeep`: a small chunk of its own) has it run when the apps load — the panel opens,
// the account or the server changes (store.ts load) —, open or not, never awaited: a failure is silent for the player,
// logged once per app, tried again at the next load.
import type { AppDef } from './registry';

const logged = new Set<string>();

/** Starts the housekeeping of each app of `apps` that has one; returns when all are done (tests), never failing. */
export function runHousekeeping(apps: readonly AppDef[]): Promise<void> {
  const runs = apps.map(a => {
    const work = a.housekeep;
    if (!work) return null;
    return Promise.resolve()
      .then(() => work())
      .catch((e: unknown) => {
        if (logged.has(a.id)) return;
        logged.add(a.id);
        console.warn(`The housekeeping of the app ${a.id} failed`, e);
      });
  });
  return Promise.all(runs).then(() => undefined);
}
