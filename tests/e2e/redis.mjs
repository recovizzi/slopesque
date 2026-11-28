// The commands the stack's server sends to its Redis, watched from the test: `redis-cli monitor` in the Redis
// container (it has no published port). Read-only: nothing changes on the server, in the cache or in the protocol.
// Used to prove the GIF cache (run/gifs.mjs). Stack mode only: the development server of the tests has no GIF key.
import { execFileSync, spawn } from 'node:child_process';
import { compose, STACK, until } from './lib.mjs';

const cli = (...args) => [...compose, 'exec', '-T', 'redis', 'timeout', '600', 'redis-cli', ...args];

/** Starts watching; `lines` from then on, in the order Redis ran them. */
export async function redisMonitor() {
  if (!STACK) throw new Error("Redis is watched in stack mode only (E2E_STACK=1): the test server's has no GIF key");
  const p = spawn('docker', cli('monitor'), { stdio: ['ignore', 'pipe', 'inherit'] });
  const stop = () => p.kill();
  process.on('exit', stop);
  const lines = [];
  let rest = '';
  p.stdout.setEncoding('utf8').on('data', d => {
    const all = (rest + d).split('\n');
    rest = all.pop();
    lines.push(...all.map(l => l.trim()));
  });
  if (!(await until(() => lines.includes('OK'), 15000))) {
    stop();
    throw new Error('redis-cli monitor did not start');
  }
  let n = 0;
  return {
    lines,
    /** Every command Redis ran before this call is in `lines`: a marker sent through Redis, seen by the monitor. */
    async sync() {
      const tag = `e2e-sync-${process.pid}-${++n}`;
      execFileSync('docker', cli('echo', tag), { stdio: 'ignore' });
      return until(() => lines.some(l => l.endsWith(`"${tag}"`)), 10000);
    },
    stop,
  };
}
