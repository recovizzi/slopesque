// The 3D engine, loaded on demand (spec T-104: the second level — at the first welcome animation or the first preview
// —, then kept for the panel's life): never in the panel's entry chunk nor in the app's (scripts/book-weight.mjs).
// `?test` in the development build: the engine's deterministic mode (`window.__MPH_TEST__`), asked by the end-to-end
// tests through the device's storage (`slp-book-test`), never in the released extension.

export type Reader = typeof import('@slopesque/book-reader');

/** `load` made once and kept; a failure is not kept: the next call tries again. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null;
  return () =>
    (loading ??= load().catch((e: unknown) => {
      loading = null;
      throw e;
    }));
}

/** The engine's module (one import for the panel's life). */
export const loadReader = once<Reader>(() => import('@slopesque/book-reader'));

/** The engine's test mode: the development build only, when the tests ask for it. */
export function testMode(): boolean {
  if (__RELEASE__) return false;
  try {
    return localStorage.getItem('slp-book-test') === '1';
  } catch {
    return false;
  }
}
