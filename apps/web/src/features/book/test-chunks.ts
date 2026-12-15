// The book's chunks loaded on demand (the studio, « Terminer »), loaded before a test file's first test: a busy machine
// takes seconds to transform their modules the first time, and a test then waits only for its screen, never for them.
// Such a test opens the studio and its windows, its thumbnails caught up first: it is given the studio's own measure.
import { beforeAll, vi } from 'vitest';

/** How long loading the chunks may take: the editors' whole graph, the first time in a worker. */
const LOADING = 120_000;
/** A test that opens the studio, on a busy machine (the whole web suite at once). */
const STUDIO_TEST = 15_000;

/** Registers, in the calling test file, the loading of the book's on-demand chunks before its tests. */
export function loadChunksFirst() {
  vi.setConfig({ testTimeout: STUDIO_TEST });
  beforeAll(async () => {
    await Promise.all([import('./studio/Studio'), import('./finish/Finish')]);
  }, LOADING);
}
