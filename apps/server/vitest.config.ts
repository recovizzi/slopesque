import { defineConfig } from 'vitest/config';

// Two projects. `unit`: the tests that build the core's providers with @nestjs/testing (test/core, test/cards: no
// database, no server) and the pure ones; they run in parallel with vitest's defaults. `integration`: every other
// test.*.ts starts the built server (dist/) on the real services, one file after the other, and waits on real time
// (the server starting, answers over the network): its timeouts are those of that work; a test that does more says so
// with its own timeout, named where it is set. The support/ helpers fail before these timeouts (ACK_MS, EVENT_MS,
// START_MS), so a failure names its cause. Nest's injection reads the decorators' metadata: the transform emits it as
// tsc does (experimentalDecorators, emitDecoratorMetadata).
const UNIT = [
  'test/core/**/*.test.ts',
  'test/cards/**/*.test.ts',
  'scripts/**/*.test.mjs',
  'test/apng.test.ts',
  'test/book-previews-pure.test.ts',
  'test/doc-pure.test.ts',
  'test/draw-webp-mux.test.ts',
  'test/gif-original.test.ts',
  'test/youtube-page.test.ts',
  'test/og-image.test.ts',
  'test/book-site.test.ts',
];

export default defineConfig({
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } },
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: UNIT, testTimeout: 5_000, hookTimeout: 10_000 } },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/**/*.test.ts'],
          exclude: UNIT,
          fileParallelism: false,
          testTimeout: 30_000, // a test that does more (whole deals, big pictures) sets its own, with its reason
          hookTimeout: 30_000,
          globalSetup: ['test/support/global-setup.ts'],
        },
      },
    ],
  },
});
