// The server the suites run against: the built one (dist/) on its own port with the development services, or the
// production stack of this Docker (E2E_STACK=1), and the admin console.
import { execFileSync, spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { until } from './wait.mjs';

export const ROOT = path.resolve(import.meta.dirname, '../..');
// E2E_STACK=1: against the production stack running on this Docker (`pnpm stack:up`, port 23180) instead of dist/,
// with infra/.env as it is (the default limit of wrong codes, the GIF keys if any); stack.override.yml only gives the
// server each suite's ROBOT_DELAY_MS (startServer() recreates it when the value changes)
export const STACK = process.env.E2E_STACK === '1';
// E2E_PORT: another port for the built server, to run several suites at once (worktrees); E2E_STACK_PORT: the stack's
// PUBLIC_PORT when a second stack runs under its own COMPOSE_PROJECT_NAME
export const PORT = STACK ? Number(process.env.E2E_STACK_PORT ?? 23180) : Number(process.env.E2E_PORT ?? 23198),
  SERVER = `http://localhost:${PORT}`;
/** The published books' origin (add-book-app): a second origin of the same server, 127.0.0.1 next to localhost (the
 *  stack's BOOKS_PUBLIC_URL is the same, tools/stack.mjs). */
export const BOOKS_URL = `http://127.0.0.1:${PORT}`;
export const compose = [
  'compose',
  '-f',
  path.resolve(import.meta.dirname, '../../infra/docker-compose.prod.yml'),
  '-f',
  path.resolve(import.meta.dirname, '../../infra/docker-compose.port.yml'), // the port 23180, as `pnpm stack:up`
  '-f',
  path.resolve(import.meta.dirname, 'stack.override.yml'),
  '--env-file',
  path.resolve(import.meta.dirname, '../../infra/.env'),
];
// a Redis database of its own per port (E2E_REDIS_DB to choose it): suites run at once (worktrees) share one address,
// and the server counts wrong account codes per address in Redis — one suite's tries would lock the other's
const REDIS_DB = Number(process.env.E2E_REDIS_DB ?? 1 + (Math.floor(PORT / 100) % 15));
const serverEnv = robotDelay => ({
  ...process.env,
  PORT: String(PORT),
  PUBLIC_URL: SERVER,
  BOOKS_PUBLIC_URL: BOOKS_URL,
  REDIS_URL: `${process.env.E2E_REDIS_URL ?? 'redis://localhost:23379'}/${REDIS_DB}`,
  LOG_LEVEL: 'warn',
  CODE_ATTEMPTS_PER_MINUTE: '1000',
  ROBOT_DELAY_MS: robotDelay,
  KLIPY_API_KEY: '',
  GIPHY_API_KEY: '',
  KLIPY_API_KEY_WITH_AD: '',
}); // no GIF key: the test spends no credit
const serverDir = path.join(ROOT, 'apps/server');

let server = null,
  robotDelay = '60';
process.on('exit', () => server?.kill());
// a failing step: the server stopped for good (the port free) before leaving, so the next suite can start its own
process.on('uncaughtException', async e => {
  console.error(e);
  await stopServer().catch(() => {});
  process.exit(1);
});
/** Nothing listens on the port (the server it binds to: 0.0.0.0). */
const portFree = () =>
  new Promise(resolve => {
    const probe = net.createServer().once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true))).listen(PORT, '0.0.0.0');
  });
/** The server started (or, in stack mode, recreated). `robotDelay`: the robots' pace in ms (the suites of the card
 *  tables play at a human one); ROBOT_DELAY_MS in the environment still wins, to slow a run down by hand. */
export async function startServer({ robotDelay: delay = 60 } = {}) {
  robotDelay = process.env.ROBOT_DELAY_MS ?? String(delay);
  if (STACK) {
    execFileSync('docker', [...compose, 'up', '-d', '--no-deps', '--no-build', 'server'], {
      stdio: 'ignore',
      env: { ...process.env, ROBOT_DELAY_MS: robotDelay },
    });
    if (!(await until(async () => (await fetch(`${SERVER}/api/health`)).ok, 60000)))
      throw new Error("the stack's server did not start");
    return;
  }
  // a server still on the port (the previous suite's, still stopping) would answer the health check, then go away
  if (!(await until(portFree, 15000))) throw new Error(`port ${PORT} still taken: another server runs there`);
  const s = (server = spawn(process.execPath, ['dist/main.js'], {
    cwd: serverDir,
    env: serverEnv(robotDelay),
    stdio: ['ignore', 'inherit', 'inherit'],
  }));
  let exit = null;
  s.once('exit', code => {
    exit = code ?? 'signal';
  });
  // the wait ends as soon as the health check answers; the limit is generous because a loaded machine (other suites,
  // the host's pauses) has taken 10 to 12 s to start the server
  const started = await until(async () => exit !== null || (await fetch(`${SERVER}/api/health`)).ok, 60000);
  if (!started || exit !== null) {
    if (server === s) server = null;
    s.kill();
    throw new Error(exit !== null ? `the server stopped at start (${exit})` : 'the server did not start');
  }
}
export async function stopServer() {
  if (STACK) {
    execFileSync('docker', [...compose, 'stop', 'server'], { stdio: 'ignore' });
    return;
  }
  if (!server) return;
  const s = server;
  server = null;
  if (s.exitCode === null && s.signalCode === null) {
    const gone = new Promise(r => s.once('exit', r));
    s.kill();
    // a server that doesn't stop within 10 s is killed outright
    if (!(await Promise.race([gone.then(() => true), new Promise(r => setTimeout(r, 10000, false))]))) {
      s.kill('SIGKILL');
      await gone;
    }
  }
  if (!(await until(portFree, 5000))) throw new Error(`port ${PORT} still taken after the server stopped`);
}
export const admin = (...args) =>
  STACK
    ? execFileSync('docker', [...compose, 'exec', '-T', 'server', 'admin', ...args], { encoding: 'utf8' })
    : execFileSync(process.execPath, ['dist/admin.js', ...args], {
        cwd: serverDir,
        env: serverEnv(robotDelay),
        encoding: 'utf8',
      });
