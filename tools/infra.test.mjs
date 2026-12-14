// @ts-check
// `pnpm test:tools`: the machine's scripts (infra/deploy.sh, infra/caddy.sh) run by `sh` against a fake `docker` and a
// fake `curl` (each call logged, each answer given by the test): nothing reaches a real Docker or the network.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

const INFRA = join(import.meta.dirname, '..', 'infra');
const scratch = mkdtempSync(join(tmpdir(), 'slopesque-infra-test-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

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

/**
 * Runs an infra script copied into a fresh folder (with its `.env`), the fakes first on the PATH.
 * @param {string} script @param {string[]} args @param {{ has: string[], out?: string, code?: number }[]} rules
 * @param {{ env?: string, files?: Record<string, string> }} [setup]
 */
function runScript(script, args, rules, { env = '', files = {} } = {}) {
  const dir = mkdtempSync(join(scratch, 'run-'));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'docker'), FAKE_DOCKER);
  writeFileSync(join(bin, 'curl'), '#!/bin/sh\nexit 0\n');
  for (const f of ['docker', 'curl']) chmodSync(join(bin, f), 0o755);
  writeFileSync(join(dir, 'rules.json'), JSON.stringify(rules));
  copyFileSync(join(INFRA, script), join(dir, script));
  writeFileSync(join(dir, '.env'), env);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  const log = join(dir, 'docker.log');
  writeFileSync(log, '');
  const r = spawnSync('sh', [join(dir, script), ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      FAKE_DOCKER_LOG: log,
      FAKE_DOCKER_RULES: join(dir, 'rules.json'),
    },
  });
  /** @type {string[][]} */
  const calls = readFileSync(log, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(l => JSON.parse(l));
  return { status: r.status, out: r.stdout + r.stderr, calls, dir };
}

describe('deploy.sh', () => {
  const image = 'ghcr.io/owner/slopesque-server:0.10.0';
  /** `docker images` as the script asks it: creation date (UTC) | name, in no particular order. */
  const images = [
    '2026-11-02 10:00:00 +0000 UTC|ghcr.io/owner/slopesque-server:0.9.0',
    '2026-12-01 10:00:00 +0000 UTC|ghcr.io/owner/slopesque-server:0.10.0',
    '2026-10-01 10:00:00 +0000 UTC|ghcr.io/owner/slopesque-server:0.8.0',
    '2026-11-20 10:00:00 +0000 UTC|slopesque-server:local-abc1234',
    '2026-09-01 10:00:00 +0000 UTC|slopesque-server:local-fff0000',
    '2026-11-25 10:00:00 +0000 UTC|ghcr.io/owner/slopesque-server:<none>',
    '2026-12-02 10:00:00 +0000 UTC|postgres:17',
  ].join('\n');
  const deploy = () =>
    runScript('deploy.sh', [image, 'pull'], [{ has: ['images'], out: `${images}\n` }], { env: 'PUBLIC_PORT=23180\n' });

  it('pulls the image, starts the stack and checks its health', () => {
    const { status, out, calls } = deploy();
    assert.equal(status, 0, out);
    assert.match(out, /✓ serveur en bonne santé/);
    assert.ok(calls.some(c => c.includes('pull') && c.includes('server')));
    assert.ok(calls.some(c => c.includes('up') && c.includes('--wait')));
  });

  it('keeps the image deployed and the 2 other ones created last, the way back: removes the older ones', () => {
    const { calls } = deploy();
    const removed = calls.filter(c => c[0] === 'rmi').flatMap(c => c.slice(1));
    // kept: 0.10.0 (deployed), local-abc1234 and 0.9.0 (created last); by name, 0.9.0 would have sorted first and
    // 0.10.0's predecessor gone
    assert.deepEqual(removed.sort(), ['ghcr.io/owner/slopesque-server:0.8.0', 'slopesque-server:local-fff0000']);
  });

  it('asks the creation dates in UTC, so that they sort as text', () => {
    const { calls } = deploy();
    const asked = calls.find(c => c[0] === 'images');
    assert.ok(asked?.join(' ').includes('{{.CreatedAt}}'));
    assert.match(readFileSync(join(INFRA, 'deploy.sh'), 'utf8'), /TZ=UTC docker images/);
  });
});

describe('caddy.sh check', () => {
  /** Caddy in a container on the `proxy` network, its sites mounted from `sites/`. */
  const caddy = (/** @type {string} */ dir, /** @type {string} */ onNetwork) => [
    { has: ['ps', '--format'], out: 'caddy caddy:2-alpine\n' },
    { has: ['inspect', 'NetworkMode'], out: 'proxy\n' },
    { has: ['inspect', 'NetworkSettings.Networks'], out: 'proxy \n' },
    { has: ['inspect', '.Args'], out: 'caddy run --config /etc/caddy/Caddyfile\n' },
    { has: ['inspect', '.Mounts'], out: `${dir}/sites|/etc/caddy/sites\n` },
    { has: ['network', 'inspect'], out: `${onNetwork} \n` },
  ];
  /** @param {string} upstream @param {string} onNetwork @param {string} [books] a second block's upstream */
  function check(upstream, onNetwork, books) {
    const site =
      `example.test {\n  reverse_proxy ${upstream}\n}\n` +
      (books ? `# the books\nlivres.example.test {\n  @write not method GET HEAD\n  reverse_proxy ${books}\n}\n` : '');
    const dir = mkdtempSync(join(scratch, 'caddy-'));
    mkdirSync(join(dir, 'sites'));
    writeFileSync(join(dir, 'sites', 'slopesque.caddyfile'), site);
    const rules = caddy(dir, onNetwork);
    return runScript('caddy.sh', ['check', join(dir, 'sites')], rules);
  }

  it('succeeds when every site joins a container named on Caddy’s network', () => {
    const { status, out } = check('slopesque-server:23100', 'caddy slopesque-server');
    assert.match(out, /✓ slopesque\.caddyfile : example\.test → slopesque-server:23100/);
    assert.equal(status, 0, out);
  });

  it('fails when a site joins a container missing from the network', () => {
    const { status, out } = check('slopesque-server:23100', 'caddy');
    assert.match(out, /✖ slopesque\.caddyfile : example\.test → slopesque-server:23100/);
    assert.equal(status, 1, out);
  });

  it("checks each block of the site: Slopesque's and the published books'", () => {
    const ok = check('slopesque-server:23100', 'caddy slopesque-server', 'slopesque-server:23100');
    assert.match(ok.out, /✓ slopesque\.caddyfile : example\.test → slopesque-server:23100/);
    assert.match(ok.out, /✓ slopesque\.caddyfile : livres\.example\.test → slopesque-server:23100/);
    assert.equal(ok.status, 0, ok.out);
    const bad = check('slopesque-server:23100', 'caddy slopesque-server', '127.0.0.1:23180');
    assert.match(bad.out, /✖ slopesque\.caddyfile : livres\.example\.test → 127\.0\.0\.1:23180/);
    assert.equal(bad.status, 1, bad.out);
  });
});
