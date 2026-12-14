import { defineConfig } from 'vitest/config';

// Pure parts of the engine only (curl, machine, framing, levels of detail, quality, dictionary, manifest): Node, no
// WebGL; the scene itself is tried in `?book-lab` and the `book` end-to-end suite.
export default defineConfig({ test: { include: ['src/**/*.test.ts'], testTimeout: 15_000 } });
