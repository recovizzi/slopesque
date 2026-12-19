// @ts-check
// Builds the engine (`pnpm --filter @slopesque/book-reader build`, after `tsc` wrote the types):
//   dist/esm/          the ESM entries for the studio and the lab (index, demo, lab), three bundled, chunks shared
//   dist/reader.iife.js, dist/reader.css   the reader of a downloaded or published book: a classic script (it must
//                      run from `file://`), its stylesheet
//   dist/reader.json   { hash, manifestVersions, sizes }: the reader's fingerprint (the server serves it as
//                      `/_/reader-<hash>.js`), the manifest versions it reads, the gzip sizes: the reader, each ESM
//                      file, and each ESM entry with the files it imports statically (what loading it costs)
// The build fails when the engine or the reader is over its weight budget, when one of them lacks three.js's
// licence notice, when the reader lacks its brand glyphs' notice, names the game or bundles a module of the Lab (under
// src/lab/, or one only the `lab` entry loads) (tools/built.mjs): the minified outputs keep legal comments and no other.
// `--watch` (`pnpm dev`): `tsc --watch` for the types, and both builds again once the sources or a workspace package
// they bundle (its dist) stop changing for QUIET_MS; a build that fails on a half-written package is made again at the
// next write. The ESM entries are built aside then swapped in: the web's dev server never finds `dist/esm/` empty.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import {
  engineChunks,
  labOnlyModules,
  labProblems,
  licenceProblems,
  readerProblems,
  weightProblems,
} from './built.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const watch = process.argv.includes('--watch');

/** The minified outputs keep the licence notices (three's MIT one) and nothing else: no JSDoc, no annotation. */
const LEGAL_ONLY = { legal: true, annotation: false, jsdoc: false };

/** The chunks a build wrote (their modules, their imports). @param {Awaited<ReturnType<typeof build>>} out */
const chunksOf = out =>
  (Array.isArray(out) ? out : 'output' in out ? [out] : []).flatMap(o =>
    o.output.flatMap(c => (c.type === 'chunk' ? [c] : [])),
  );

/** @returns {import('vite').InlineConfig} */
const common = () => ({
  configFile: false,
  root,
  logLevel: /** @type {const} */ ('warn'),
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});

/** The ESM entries, swapped in once built; their chunks. */
async function esm() {
  const next = path.join(dist, 'esm.next'),
    out = path.join(dist, 'esm'),
    old = path.join(dist, 'esm.old');
  const built = await build({
    ...common(),
    build: {
      outDir: next,
      emptyOutDir: true,
      minify: true,
      sourcemap: false,
      target: 'es2022',
      lib: {
        entry: {
          index: path.join(root, 'src/index.ts'),
          demo: path.join(root, 'src/demo/index.ts'),
          lab: path.join(root, 'src/lab/index.ts'),
        },
        formats: ['es'],
      },
      // the chunk the entries share with three and the scene is the engine's (else named after its first module)
      rollupOptions: {
        output: {
          comments: LEGAL_ONLY,
          chunkFileNames: chunk =>
            chunk.moduleIds.some(id => /[\\/]node_modules[\\/]three[\\/]/.test(id))
              ? 'engine-[hash].js'
              : '[name]-[hash].js',
        },
      },
    },
  });
  fs.rmSync(old, { recursive: true, force: true });
  if (fs.existsSync(out)) fs.renameSync(out, old);
  fs.renameSync(next, out);
  fs.rmSync(old, { recursive: true, force: true });
  return chunksOf(built);
}

/** The standalone reader; its chunks. */
async function iife() {
  const out = await build({
    ...common(),
    build: {
      outDir: dist,
      emptyOutDir: false,
      minify: true,
      sourcemap: false,
      target: 'es2020',
      lib: {
        entry: path.join(root, 'src/standalone/main.ts'),
        formats: ['iife'],
        name: 'MphReader',
        fileName: () => 'reader.iife.js',
        cssFileName: 'reader',
      },
      rollupOptions: { output: { comments: LEGAL_ONLY } },
    },
  });
  return chunksOf(out);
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
  return info;
}

/** Fails the build over its weight budget, without its licence notices, with the game's name in the reader, or with a
 *  module of the Lab in it (`readerModules`: what the reader bundles; `labOnly`: what only the `lab` entry loads). */
function verify(
  /** @type {ReturnType<typeof describe>} */ info,
  /** @type {string[]} */ readerModules,
  /** @type {string[]} */ labOnly,
) {
  const esmDir = path.join(dist, 'esm');
  /** @type {Record<string, string>} */
  const files = { 'dist/reader.iife.js': fs.readFileSync(path.join(dist, 'reader.iife.js'), 'utf8') };
  // the weight's problems first: a missing entry is said there (« rebuild »), not met here
  const problems = weightProblems(info);
  const engine = engineChunks(info);
  for (const f of engine.files) files[`dist/esm/${f}`] = fs.readFileSync(path.join(esmDir, f), 'utf8');
  problems.push(...engine.problems, ...licenceProblems(files));
  problems.push(
    ...readerProblems({
      'dist/reader.iife.js': files['dist/reader.iife.js'],
      'dist/reader.css': fs.readFileSync(path.join(dist, 'reader.css'), 'utf8'),
    }),
    ...labProblems(readerModules, labOnly, root),
  );
  if (problems.length) throw new Error(`the engine's build is refused:\n${problems.join('\n')}`);
}

async function buildAll() {
  const labOnly = labOnlyModules(await esm());
  const reader = (await iife()).flatMap(c => c.moduleIds);
  verify(describe(), reader, labOnly);
}

if (watch) {
  spawn('tsc', ['-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'], {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  });
  const QUIET_MS = 1500;
  let running = false,
    again = false;
  /** @type {NodeJS.Timeout | undefined} */
  let quiet;
  const schedule = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => void rebuild(), QUIET_MS);
  };
  const rebuild = async () => {
    if (running) return void (again = true);
    running = true;
    try {
      await buildAll();
      console.log(`[book-reader] built (${new Date().toLocaleTimeString()})`);
    } catch (e) {
      const reason = e instanceof Error ? e.message.split('\n').slice(0, 4).join('\n') : String(e);
      console.error(`[book-reader] build failed, made again at the next change:\n${reason}`);
    }
    running = false;
    if (again) {
      again = false;
      schedule();
    }
  };
  // the sources, and the dist of every workspace package the builds bundle
  const bundled = new Set();
  (function add(/** @type {string} */ dir) {
    const { dependencies = {} } = /** @type {{ dependencies?: Record<string, string> }} */ (
      JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
    );
    for (const name of Object.keys(dependencies).filter(n => n.startsWith('@slopesque/'))) {
      const real = fs.realpathSync(path.join(dir, 'node_modules', name));
      if (!bundled.has(real)) {
        bundled.add(real);
        add(real);
      }
    }
  })(root);
  for (const dir of [path.join(root, 'src'), ...[...bundled].map(p => path.join(p, 'dist'))])
    try {
      fs.watch(dir, { recursive: true }, schedule);
    } catch {
      console.error(`[book-reader] ${dir} not watched: build that package first (pnpm dev builds them all)`);
    }
  schedule();
} else await buildAll();
