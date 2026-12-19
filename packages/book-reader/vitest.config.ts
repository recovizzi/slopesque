import { defineConfig } from 'vitest/config';

// Pure parts of the engine (curl, machine, framing, levels of detail, quality, dictionary, manifest) and the scene's
// objects posed without drawing: Node, no WebGL; the drawn scene is tried in `?book-lab` and the `book` end-to-end
// suite. The build's own checks (tools/: weight budget, licence notice) are tried here too.
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'tools/**/*.test.mjs'] } });
