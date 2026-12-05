// Dessin's projects (design.md § 11): the store of a scope — on the device, or in memory only when IndexedDB is
// missing or refuses to open (rule 5) —, its projects past their 30 days deleted as it opens.
import { idbAvailable } from '../../../../lib/idb';
import { openDevice } from './device';
import { MemoryProjects } from './memory';
import type { ProjectStore } from './store';

export type { NewProject, OpenedProject, ProjectStore, Work } from './store';
export * from './rules';

/** The projects of `scope` (lib/app-memory.ts appsScope), swept of the expired ones. */
export async function openProjects(scope: string, now = Date.now()): Promise<ProjectStore> {
  let store: ProjectStore = new MemoryProjects(scope);
  if (idbAvailable())
    try {
      store = await openDevice(scope);
    } catch {
      /* refused (a private window): in memory, said by the home */
    }
  await store.sweep(now).catch(() => 0);
  return store;
}

const opened = new Map<string, Promise<ProjectStore>>();
/** The store of `scope`, opened once for the panel's life (the app's view reads it with `use`). */
export function projectsOf(scope: string): Promise<ProjectStore> {
  let store = opened.get(scope);
  if (!store) opened.set(scope, (store = openProjects(scope)));
  return store;
}
