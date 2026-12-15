// The panel's app, built into the extension (MV3): relative paths, no inline script, and no file name starting with
// « _ » (Chrome refuses to load such an extension): every output file is named `assets/<kind>-<hash>`, but the drawing
// editor's fonts, which keep their folder and their licence beside them (`fonts/<key>/`, as in the sources), and the
// books' MP3 encoder, its `.wasm` beside its LGPL licence (`lame/`).
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// the extension's version (apps/extension/package.json, its only source): sent to the server, shown in the Extension tab
const version = (
  JSON.parse(readFileSync(new URL('../extension/package.json', import.meta.url), 'utf8')) as { version: string }
).version;

/** A font of the drawing editor or its licence: `fonts/<key>/<file>`. */
const FONT = /\/features\/draw\/editor\/fonts\/([a-z]+)\/[^/]+$/;
const fontKeyOf = (paths: readonly string[]) => paths.map(p => FONT.exec(p.replaceAll('\\', '/'))?.[1]).find(Boolean);
/** The MP3 encoder's `.wasm` or its licence: `lame/<file>`. */
const LAME = /\/features\/book\/sound\/lame\/[^/]+$/;
const isLame = (paths: readonly string[]) => paths.some(p => LAME.test(p.replaceAll('\\', '/')));

export default defineConfig({
  base: './',
  define: {
    __EXT_VERSION__: JSON.stringify(version),
    __RELEASE__: JSON.stringify(process.env.SLOPESQUE_RELEASE === '1'),
  },
  plugins: [react()],
  // WEB_PORT: another port, for a second checkout's `pnpm dev` beside the first (its server then on .env's PORT, and
  // VITE_SERVER_URL pointing at it)
  server: { port: Number(process.env.WEB_PORT) || 23173, strictPort: true },
  test: {
    setupFiles: ['./src/test-setup.ts'],
    sequence: { hooks: 'list' },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/c-[hash].js',
        assetFileNames: ({ originalFileNames }) => {
          const key = fontKeyOf(originalFileNames);
          if (key) return `fonts/${key}/[name][extname]`;
          return isLame(originalFileNames) ? 'lame/[name][extname]' : 'assets/a-[hash][extname]';
        },
      },
    },
  },
  // the encoder's worker loads the `.wasm` itself: its build names it the same way
  worker: {
    rollupOptions: {
      output: {
        assetFileNames: ({ originalFileNames }) =>
          isLame(originalFileNames) ? 'lame/[name][extname]' : 'assets/a-[hash][extname]',
      },
    },
  },
});
