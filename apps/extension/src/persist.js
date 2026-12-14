// @ts-check
// The extension's storage kept by Firefox (add-book-app, book-storage): Ma Petite Histoire's books live in the
// extension's origin (OPFS, IndexedDB); Chrome keeps them with `unlimitedStorage`, Firefox only once the storage is
// persistent — asked here, by the background, where Firefox grants it to an extension without a prompt.

/** Whether this is Firefox (its extension pages' scheme). */
export const isFirefox = (url = chrome.runtime.getURL('')) => url.startsWith('moz-extension:');

/** What the background uses of `navigator.storage`. */
/** @typedef {{ persisted?: () => Promise<boolean>, persist?: () => Promise<boolean> }} StorageLike */

/**
 * The storage made persistent under Firefox (nothing elsewhere); whether it is.
 * @param {StorageLike | undefined} storage
 * @param {boolean} firefox
 */
export async function persistStorage(storage = globalThis.navigator?.storage, firefox = isFirefox()) {
  if (!firefox || !storage?.persist) return false;
  try {
    if (await storage.persisted?.()) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}
