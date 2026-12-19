// What the apps' stores share when storing fails: a full disk (`QuotaExceededError`) is told apart from any other
// failure, and an error already of the app's kind is kept as is. Each app keeps its own error class and its words.

/** Whether a thrown value is the browser's « no room left » error. */
export function isQuotaError(e: unknown): boolean {
  return (e instanceof Error || e instanceof DOMException) && e.name === 'QuotaExceededError';
}

/** Any failure as the app's own error: the same one when it already is, `quota` for a full disk, else `broken`. */
export function asStoreError<E extends Error>(
  e: unknown,
  isOwn: (e: unknown) => e is E,
  make: (kind: 'quota' | 'broken') => E,
): E {
  return isOwn(e) ? e : make(isQuotaError(e) ? 'quota' : 'broken');
}
