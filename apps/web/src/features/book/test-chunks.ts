// The book's chunks loaded on demand (the studio, « Terminer »), loaded before a test file's first test: a busy machine
// takes seconds to transform their modules the first time, and a test then waits only for its screen, never for them.
import { beforeAll } from 'vitest';

/** How long loading the chunks may take: the editors' whole graph, the first time in a worker. */
const LOADING = 120_000;

/** Registers, in the calling test file, the loading of the book's on-demand chunks before its tests. */
export function loadChunksFirst() {
  beforeAll(async () => {
    await Promise.all([import('./studio/Studio'), import('./finish/Finish')]);
  }, LOADING);
}
