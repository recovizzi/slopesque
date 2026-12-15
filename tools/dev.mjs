// @ts-check
// `pnpm dev`: the services in Docker (Postgres, Redis, RustFS), the packages built, then everything in watch mode:
// packages, server (migrations at its start) and the web app. Works on a fresh clone, without any key.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DEV_MARK } from './dev-mark.mjs';
import { ROOT, readEnv } from './env.mjs';

/** @param {string} cmd @param {string[]} args */
const run = (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT }).status === 0;
const { file } = readEnv();
console.log(`Configuration : ${file.endsWith('.example') ? '.env.example (pas de .env)' : '.env'}`);
if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
  console.error('Docker ne répond pas : lance Docker, puis relance `pnpm dev`.');
  process.exit(1);
}
if (!run('docker', ['compose', '-f', 'infra/docker-compose.yml', 'up', '-d', '--wait'])) process.exit(1);
// the mark that makes `pnpm build` refuse to run beside this dev (build-guard.mjs), gone when it stops
mkdirSync(dirname(DEV_MARK), { recursive: true });
writeFileSync(DEV_MARK, String(process.pid));
process.on('exit', () => rmSync(DEV_MARK, { force: true }));
if (!run('pnpm', ['exec', 'turbo', 'run', 'build', '--filter=./packages/*', '--output-logs=errors-only']))
  process.exit(1);
const dev = spawn(
  'pnpm',
  [
    'exec',
    'turbo',
    'run',
    'dev',
    '--filter=./packages/*',
    '--filter=@slopesque/server',
    '--filter=@slopesque/web',
    '--ui=stream',
  ],
  { stdio: 'inherit', cwd: ROOT },
);
for (const s of /** @type {const} */ (['SIGINT', 'SIGTERM'])) process.on(s, () => dev.kill(s));
// Ctrl+Z stops the whole dev instead of suspending it: suspended, turbo no longer reads what the server and Vite
// write, and both hang at their next log line (the port open, but no answer). The whole job is interrupted as by
// Ctrl+C, then resumed so that the stopped processes receive it (signal 0 = this process group, the terminal job).
if (process.platform !== 'win32')
  process.on('SIGTSTP', () => {
    console.error(
      '\nCtrl+Z arrête `pnpm dev` : suspendu, il bloquerait le serveur et Vite. Relance-le, et lance les autres commandes dans un second terminal.',
    );
    process.kill(0, 'SIGINT');
    process.kill(0, 'SIGCONT');
  });
dev.on('exit', code => process.exit(code ?? 0));
