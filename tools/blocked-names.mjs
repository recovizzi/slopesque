// @ts-check
// The file names that ad blockers' default lists block (uBlock Origin's: EasyList, EasyPrivacy, uBlock filters). The
// dev server serves every module at its own path, so a module named like a tracker is refused by the reader's blocker
// (net::ERR_BLOCKED_BY_CLIENT) and the whole page that imports it fails to load. Only the names these lists really
// block, checked against them, are listed here: a name like `tracking` or `banner` is not.

/** A module's name (before its first dot, case ignored) that a default list blocks. */
const NAMES = new Set(['fingerprint', 'advert', 'beacon', 'evercookie', 'gtag', 'matomo', 'piwik']);
/** A folder's name that a default list blocks. */
const FOLDERS = new Set(['ads', 'matomo', 'piwik']);
/** A word blocked wherever it is in a path. */
const ANYWHERE = /piwik/i;

/**
 * The reason a blocker would refuse this file, or null.
 * @param {string} file a path relative to the repository, with `/`
 */
export function blockedName(file) {
  const parts = file.split('/');
  const base = (parts.at(-1) ?? '').split('.')[0].toLowerCase();
  if (NAMES.has(base)) return `its name « ${base} »`;
  const folder = parts.slice(0, -1).find(p => FOLDERS.has(p.toLowerCase()));
  if (folder) return `its folder « ${folder} »`;
  if (ANYWHERE.test(file)) return `the word « ${ANYWHERE.source} »`;
  return null;
}
