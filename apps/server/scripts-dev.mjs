// `pnpm dev` for the server: tsc in watch mode, and node restarted when dist changes, its own or a workspace
// package's it runs: a package rebuilt (its watcher) restarts it once its files are all written, so the server never
// keeps running a package's old code, nor stays down after a start that failed on a half-written package. Both stop
// together.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, watch, writeFileSync } from 'node:fs';

/** The workspace packages the server runs, and theirs. */
const packages = new Set();
(function add(dir) {
  const { dependencies = {} } = /** @type {{ dependencies?: Record<string, string> }} */ (
    JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'))
  );
  for (const name of Object.keys(dependencies).filter(n => n.startsWith('@slopesque/'))) {
    const real = realpathSync(`${dir}/node_modules/${name}`);
    if (!packages.has(real)) {
      packages.add(real);
      add(real);
    }
  }
})('.');

const tsc = spawn('npx', ['tsc', '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'], {
  stdio: 'inherit',
});
// a package rebuilt is one restart, after QUIET_MS without a write to its dist: this file, watched by node, is touched
const QUIET_MS = 2000;
const TRIGGER = 'node_modules/.cache/server-dev-restart';
mkdirSync('node_modules/.cache', { recursive: true });
writeFileSync(TRIGGER, '');
/** @type {NodeJS.Timeout | undefined} */
let quiet;
for (const p of packages)
  try {
    watch(`${p}/dist`, { recursive: true }, () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => writeFileSync(TRIGGER, String(Date.now())), QUIET_MS);
    });
  } catch {
    // a package without its dist: `pnpm dev` builds them all before
  }
const node = spawn(
  process.execPath,
  ['--watch-path=dist', `--watch-path=${TRIGGER}`, '--watch-preserve-output', 'dist/main.js'],
  {
    stdio: 'inherit',
  },
);
const stop = () => {
  clearTimeout(quiet);
  tsc.kill();
  node.kill();
};
for (const s of ['SIGINT', 'SIGTERM'])
  process.on(s, () => {
    stop();
    process.exit(0);
  });
node.on('exit', code => {
  tsc.kill();
  process.exit(code ?? 0);
});
