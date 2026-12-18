// @ts-check
// For `pnpm test:tools`: the machine's scripts (infra/*.sh) run by `sh` in a fresh folder against a fake `docker`, a
// fake `curl` and a fake `sudo` (each docker call logged, each answer given by the test): nothing reaches a real Docker,
// the network or another account.
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const INFRA = join(import.meta.dirname, '..', 'infra');

/** The fake docker: the first rule whose every `has` is in its arguments answers `out` (exit `code`, 0 by default). */
const FAKE_DOCKER = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2), line = args.join(' ');
fs.appendFileSync(process.env.FAKE_DOCKER_LOG, JSON.stringify(args) + '\\n');
for (const r of JSON.parse(fs.readFileSync(process.env.FAKE_DOCKER_RULES, 'utf8')))
  if (r.has.every(h => line.includes(h))) {
    process.stdout.write(r.out ?? '');
    process.exit(r.code ?? 0);
  }
`;

/** @typedef {{ has: string[], out?: string, code?: number }} Rule */

/** A scratch folder for a test file, removed by `done()`. */
export function scratchDir() {
  const dir = mkdtempSync(join(tmpdir(), 'slopesque-infra-test-'));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}

/**
 * Runs an infra script copied into a fresh folder of `scratch` (with its `.env` and the other infra scripts it calls),
 * the fakes first on the PATH. The fake curl always fails: a script that still needs it shows.
 * @param {string} scratch @param {string} script @param {string[]} args @param {Rule[]} rules
 * @param {{ env?: string, files?: Record<string, string>, with?: string[], stdin?: string }} [setup]
 */
export function runScript(scratch, script, args, rules, { env = '', files = {}, with: also = [], stdin = '' } = {}) {
  const dir = mkdtempSync(join(scratch, 'run-'));
  for (const f of [script, ...also]) copyFileSync(join(INFRA, f), join(dir, f));
  writeFileSync(join(dir, '.env'), env);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  const fakes = fakeBin(dir, rules);
  const r = spawnSync('sh', [join(dir, script), ...args], { cwd: dir, encoding: 'utf8', input: stdin, env: fakes.env });
  return { status: r.status, out: r.stdout + r.stderr, calls: fakes.calls(), sleeps: fakes.sleeps(), dir };
}

/**
 * The fakes in `<dir>/bin`: docker (its calls logged), a curl that always fails (a script that still needs it shows),
 * a sudo that runs `sudo -iu <account> <command…>` as is and a sleep that returns at once (its calls logged: a script's
 * waiting loop costs no time). Returns the environment that puts them first.
 * @param {string} dir @param {Rule[]} rules
 */
export function fakeBin(dir, rules) {
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'docker'), FAKE_DOCKER);
  writeFileSync(join(bin, 'curl'), '#!/bin/sh\nexit 7\n');
  writeFileSync(join(bin, 'sudo'), '#!/bin/sh\n[ "$1" = -v ] && exit 0\nshift 2\nexec "$@"\n');
  writeFileSync(join(bin, 'sleep'), '#!/bin/sh\necho "$*" >> "$FAKE_SLEEP_LOG"\nexit 0\n');
  for (const f of ['docker', 'curl', 'sudo', 'sleep']) chmodSync(join(bin, f), 0o755);
  const log = join(dir, 'docker.log');
  writeFileSync(log, '');
  const sleepLog = join(dir, 'sleep.log');
  writeFileSync(sleepLog, '');
  writeFileSync(join(dir, 'rules.json'), JSON.stringify(rules));
  return {
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      FAKE_DOCKER_LOG: log,
      FAKE_SLEEP_LOG: sleepLog,
      FAKE_DOCKER_RULES: join(dir, 'rules.json'),
    },
    /** @returns {string[][]} each docker call's arguments */
    calls: () =>
      readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map(l => JSON.parse(l)),
    /** @returns {string[]} the arguments of each `sleep` call */
    sleeps: () => readFileSync(sleepLog, 'utf8').split('\n').filter(Boolean),
  };
}

/**
 * `docker ps` as infra/compose.sh asks it for the stack's containers: service|name|ports|networks.
 * @param {string[]} rows
 * @returns {Rule}
 */
export const stackPs = rows => ({ has: ['ps', 'com.docker.compose.project=slopesque'], out: `${rows.join('\n')}\n` });

/** The stack's data services, on the internal network only. */
export const DATA_SERVICES = [
  'postgres|slopesque-postgres-1|5432/tcp|slopesque_default',
  'redis|slopesque-redis-1|6379/tcp|slopesque_default',
  'rustfs|slopesque-rustfs-1|9000/tcp|slopesque_default',
];
