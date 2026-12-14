// The `.mph` backups (openspec add-book-app, « Sauvegardes .mph »): by hand — the project downloaded by the browser
// (lib/save-file.ts) — or automatic once the player turns it on — written over `Téléchargements/Ma Petite Histoire/
// <slug>.mph` by `chrome.downloads`, the optional « downloads » permission asked at that moment (refused: the switch
// goes back off, said); or every book at once (« Tout sauvegarder maintenant »). Either way the book's backup is dated
// (the reminder after 30 days goes). These files survive the extension's removal.
import { saveAs } from '../../lib/save-file';
import type { BookStore } from './storage';

/** The folder of the automatic backups, in the downloads. */
export const BACKUP_FOLDER = 'Ma Petite Histoire';
/** Said when the permission is refused. */
export const AUTO_REFUSED =
  'Sans la permission de gérer les téléchargements, la sauvegarde automatique reste éteinte : sauvegarde à la main.';
/** Said where the extension's APIs are missing (a page outside the extension). */
export const AUTO_MISSING = 'La sauvegarde automatique ne marche que dans l’extension.';

/** What the backups use of the extension's APIs (a test gives its own). */
export interface DownloadsApi {
  permissions: {
    contains(p: { permissions: 'downloads'[] }): Promise<boolean>;
    request(p: { permissions: 'downloads'[] }): Promise<boolean>;
  };
  /** Present only once the permission is given. */
  downloads?: {
    download(o: { url: string; filename: string; conflictAction: 'overwrite'; saveAs: false }): Promise<number>;
  };
}

const PERMISSION: { permissions: 'downloads'[] } = { permissions: ['downloads'] };

/** The extension's APIs, or null outside it. */
export function downloadsApi(): DownloadsApi | null {
  if (typeof chrome === 'undefined' || typeof chrome.permissions?.request !== 'function') return null;
  return chrome;
}

/** Whether the automatic backup can write (the permission given). */
export async function canAutoBackup(api = downloadsApi()): Promise<boolean> {
  return !!api && (await api.permissions.contains(PERMISSION).catch(() => false));
}

/** The permission asked (the switch turned on: a gesture of the player); null when given, else the sentence to say. */
export async function askAutoBackup(api = downloadsApi()): Promise<string | null> {
  if (!api) return AUTO_MISSING;
  if (await canAutoBackup(api)) return null;
  const given = await api.permissions.request(PERMISSION).catch(() => false);
  return given ? null : AUTO_REFUSED;
}

/** The book's project downloaded by the browser (`a`: the window's hidden link), its backup dated. */
export async function saveProject(store: BookStore, id: string, a: HTMLAnchorElement) {
  const { blob, name } = await store.exportMph(id);
  saveAs(a, blob, name);
  return store.backedUp(id);
}

/** The book's project written over its automatic backup; false when the permission is missing (nothing done). */
export async function autoBackup(store: BookStore, id: string, api = downloadsApi()): Promise<boolean> {
  const download = api?.downloads?.download;
  if (!api || !download || !(await canAutoBackup(api))) return false;
  const { blob, name } = await store.exportMph(id);
  const url = URL.createObjectURL(blob);
  try {
    await download.call(api.downloads, {
      url,
      filename: `${BACKUP_FOLDER}/${name}`,
      conflictAction: 'overwrite',
      saveAs: false,
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  await store.backedUp(id);
  return true;
}

/** Every book saved at once, one after the other: written over its automatic backup when the permission is given,
 *  else downloaded by the browser. Resolves with how many were. */
export async function saveAll(store: BookStore, ids: readonly string[], a: HTMLAnchorElement, api = downloadsApi()) {
  const auto = await canAutoBackup(api);
  for (const id of ids) if (!(auto && (await autoBackup(store, id, api)))) await saveProject(store, id, a);
  return ids.length;
}
