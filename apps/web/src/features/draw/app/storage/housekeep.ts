// Dessin's housekeeping (registry `housekeep`, run when the apps load, Dessin open or not; design.md § 12): the
// projects opened for the last time 30 days ago or more deleted, with their blobs, in EVERY `slp-draw:*` database (each
// server and account of this device). A small module of its own: it loads neither the app nor the editor.
import { listDatabases, openDb } from '../../../../lib/idb';
import { DB_PREFIX, DB_VERSION, DeviceProjects, upgrade } from './device';

/** The projects deleted, in all; nothing where the browser can't list its databases (each store sweeps its own as it
 *  opens). Rejects on the first database that fails (the apps' housekeeping logs it, tried again at the next load). */
export async function housekeep(now = Date.now()): Promise<number> {
  const names = ((await listDatabases()) ?? []).filter(n => n.startsWith(DB_PREFIX));
  let gone = 0;
  for (const name of names) {
    const store = new DeviceProjects(await openDb(name, DB_VERSION, upgrade));
    try {
      gone += await store.sweep(now);
    } finally {
      store.close();
    }
  }
  return gone;
}
