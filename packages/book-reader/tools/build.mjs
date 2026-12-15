// @ts-check
// Builds the engine (`pnpm --filter @slopesque/book-reader build`, after `tsc` wrote the types):
//   dist/esm/          the ESM entries for the studio and the lab (index, demo, lab), three bundled, chunks shared
//   dist/reader.iife.js, dist/reader.css   the reader of a downloaded or published book: a classic script (it must
//                      run from `file://`), its stylesheet
//   dist/reader.json   { hash, manifestVersions, sizes }: the reader's fingerprint (the server serves it as
//                      `/_/reader-<hash>.js`), the manifest versions it reads, the gzip sizes (the web's weight check,
//                      apps/web/scripts/book-weight.mjs): the reader, each ESM file, and each ESM entry with the files
//                      it imports statically (what loading it costs)
// `--watch` rebuilds on change (with `tsc --watch` for the types).
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const watch = process.argv.includes('--watch');

/** Which build is writing (`busy`) and which has written at least once (`done`): `reader.json` describes both outputs, so
 *  it is written only when neither is being written (in watch mode the two builds run side by side, and a rebuild empties
 *  `dist/esm/` while the other one may be closing). */
const state = { esm: { busy: false, done: false }, iife: { busy: false, done: false } };

/** @returns {import('vite').Plugin} */
function describeWhenSettled(/** @type {'esm' | 'iife'} */ name) {
  return {
    name: 'mph-describe',
    buildStart() {
      state[name].busy = true;
    },
    closeBundle() {
      state[name].busy = false;
      state[name].done = true;
      if (Object.values(state).some(s => s.busy || !s.done)) return;
      try {
        describe();
      } catch (e) {
        const reason = e instanceof Error ? (e.stack ?? e.message) : String(e);
        console.error(`[book-reader] reader.json not written: ${reason}`);
        if (!watch) throw e;
        console.error('[book-reader] it is written again at the next rebuild.');
      }
    },
  };
}

/** @returns {import('vite').InlineConfig} */
const common = (/** @type {'esm' | 'iife'} */ name) => ({
  configFile: false,
  root,
  logLevel: 'warn',
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [describeWhenSettled(name)],
});

async function esm() {
  await build({
    ...common('esm'),
    build: {
      outDir: path.join(dist, 'esm'),
      emptyOutDir: true,
      minify: true,
      sourcemap: false,
      target: 'es2022',
      watch: watch ? {} : null,
      lib: {
        entry: {
          index: path.join(root, 'src/index.ts'),
          demo: path.join(root, 'src/demo/index.ts'),
          lab: path.join(root, 'src/lab/index.ts'),
        },
        formats: ['es'],
      },
    },
  });
}

async function iife() {
  await build({
    ...common('iife'),
    build: {
      outDir: dist,
      emptyOutDir: false,
      minify: true,
      sourcemap: false,
      target: 'es2020',
      watch: watch ? {} : null,
      lib: {
        entry: path.join(root, 'src/standalone/main.ts'),
        formats: ['iife'],
        name: 'MphReader',
        fileName: () => 'reader.iife.js',
        cssFileName: 'reader',
      },
    },
  });
}

const gz = (/** @type {string} */ file) => gzipSync(fs.readFileSync(file), { level: 9 }).length;

/** The ESM files `file` loads statically, itself included (a dynamic `import(…)` left out). */
function closure(/** @type {string} */ dir, /** @type {string} */ file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const code = fs.readFileSync(path.join(dir, file), 'utf8');
  for (const m of code.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([^"']+\.js)["']/g)) closure(dir, m[1], seen);
  return seen;
}

/** The fingerprint and the sizes of what was built. */
function describe() {
  const reader = path.join(dist, 'reader.iife.js');
  const css = path.join(dist, 'reader.css');
  const hash = createHash('sha256')
    .update(fs.readFileSync(reader))
    .update(fs.existsSync(css) ? fs.readFileSync(css) : '')
    .digest('hex')
    .slice(0, 16);
  const esmDir = path.join(dist, 'esm');
  /** @type {Record<string, number>} */
  const esmSizes = {};
  for (const f of fs.readdirSync(esmDir)) if (f.endsWith('.js')) esmSizes[f] = gz(path.join(esmDir, f));
  /** @type {Record<string, { gzip: number, files: string[] }>} */
  const entries = {};
  for (const name of ['index', 'demo', 'lab']) {
    const files = [...closure(esmDir, `${name}.js`)].sort();
    entries[name] = { gzip: files.reduce((sum, f) => sum + (esmSizes[f] ?? 0), 0), files };
  }
  const source = fs.readFileSync(path.join(root, 'src/book/manifest.ts'), 'utf8');
  const m = /MANIFEST_VERSIONS = \{ min: (\d+), max: (\d+) \}/.exec(source);
  if (!m) throw new Error('MANIFEST_VERSIONS introuvable dans src/book/manifest.ts');
  const info = {
    hash,
    manifestVersions: [Number(m[1]), Number(m[2])],
    sizes: { reader: gz(reader), esm: esmSizes, entries },
  };
  fs.writeFileSync(path.join(dist, 'reader.json'), `${JSON.stringify(info, null, 2)}\n`);
}

if (watch) {
  spawn('tsc', ['-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'], {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  });
  await Promise.all([esm(), iife()]);
} else {
  await esm();
  await iife();
}
