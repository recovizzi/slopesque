// @ts-check
// `pnpm test:tools`: `pnpm deploy:prod --dry-run` end to end — the run.sh it prints is run as the machine would run it,
// against the fakes of tools/infra-fakes.mjs (docker, sudo; the deploy account's home in a scratch folder): the files it
// sends, the read-only --check and its exposure, a deploy on the proxy's network, --books (the server recreated, then
// Caddy reloaded on the container's upstream). Nothing reaches a machine: --dry-run never connects.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { DATA_SERVICES, fakeBin, INFRA, scratchDir, stackPs } from './infra-fakes.mjs';

const ROOT = join(import.meta.dirname, '..');
const scratch = scratchDir();
after(scratch.done);

/** Every file of infra/ the machine gets: all but the development services and the Caddy template (sent filled in). */
const MACHINE_FILES = readdirSync(INFRA)
  .filter(f => !['docker-compose.yml', 'Caddyfile.template'].includes(f) && !f.startsWith('.'))
  .sort();
const PROXIED =
  'PUBLIC_URL=https://slopesque.example.test\nPUBLIC_PORT=23180\nPUBLIC_BIND=127.0.0.1\nPROXY_NETWORK=proxy\n';
const OLD = '# the compose file of the version deployed before\n';

/** @param {string[]} args @param {Record<string, string>} [env] */
const dryRun = (args, env = {}) =>
  spawnSync(process.execPath, [join(ROOT, 'tools/deploy.mjs'), '--dry-run', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      DEPLOY_SSH_HOST: 'machine.test',
      DEPLOY_USER: 'deploy',
      DEPLOY_DIR: 'slopesque',
      PROD_PUBLIC_URL: 'https://slopesque.example.test',
      PROD_BOOKS_URL: 'https://livres.example.test',
      ...env,
    },
  });

/**
 * `pnpm deploy:prod --dry-run <args>`, then its run.sh on a fake machine: the deploy account's infra/ holds `infraEnv`
 * and an old compose file, Caddy (in a container on the `proxy` network) serves `<root>/sites`, the stack's containers
 * are `containers`. `bundle`: the files --dry-run prepared but did not keep (books.env…).
 * @param {string[]} args @param {{ infraEnv?: string | null, containers?: string[], bundle?: Record<string, string> }} [o]
 */
function onMachine(args, { infraEnv = PROXIED, containers = [], bundle = {} } = {}) {
  const root = mkdtempSync(join(scratch.dir, 'machine-'));
  const home = join(root, 'home'),
    infra = join(home, 'slopesque', 'infra'),
    sites = join(root, 'sites'),
    D = join(root, 'bundle');
  for (const d of [infra, sites, D]) mkdirSync(d, { recursive: true });
  if (infraEnv !== null) writeFileSync(join(infra, '.env'), infraEnv);
  writeFileSync(join(infra, 'docker-compose.prod.yml'), OLD);
  const dry = dryRun(args, { DEPLOY_CADDY_DIR: sites });
  assert.equal(dry.status, 0, dry.stderr);
  const run = dry.stdout.match(/--- run\.sh \(sur la machine\)\n([\s\S]*?)--- /)?.[1] ?? '';
  const site = dry.stdout.match(/--- site\.caddyfile\n([\s\S]*?)--- fichiers/)?.[1];
  for (const f of MACHINE_FILES) copyFileSync(join(INFRA, f), join(D, f));
  for (const [name, text] of Object.entries({ ...bundle, ...(site ? { 'site.caddyfile': site } : {}) }))
    writeFileSync(join(D, name), text);
  writeFileSync(join(root, 'run.sh'), run.replace(/^D=.*$/m, `D=${D}`));
  const fakes = fakeBin(root, [
    stackPs(containers),
    { has: ['exec', '-T', 'server', 'wget'] },
    { has: ['ps', '--format'], out: 'caddy caddy:2-alpine\n' },
    { has: ['inspect', 'NetworkMode'], out: 'proxy\n' },
    { has: ['inspect', 'NetworkSettings.Networks'], out: 'proxy \n' },
    { has: ['inspect', '.Args'], out: 'caddy run --config /etc/caddy/Caddyfile\n' },
    { has: ['inspect', '.Mounts'], out: `${sites}|/etc/caddy/sites\n` },
    { has: ['network', 'inspect'], out: 'caddy slopesque-server \n' },
  ]);
  const r = spawnSync('sh', [join(root, 'run.sh')], { cwd: root, encoding: 'utf8', env: { ...fakes.env, HOME: home } });
  return { dry: dry.stdout, status: r.status, out: r.stdout + r.stderr, calls: fakes.calls(), infra, sites };
}

describe('pnpm deploy:prod --dry-run: the files sent', () => {
  it('sends every machine file of infra/, as the Release workflow does', () => {
    const r = dryRun(['--image', 'local']);
    assert.equal(r.status, 0, r.stderr);
    const sent = (r.stdout.match(/--- fichiers : (.*)/)?.[1] ?? '').split(', ').filter(f => f !== 'run.sh');
    assert.deepEqual(sent.sort(), MACHINE_FILES);
    const workflow = readFileSync(join(ROOT, '.github/workflows/release.yml'), 'utf8');
    const scp = workflow.split('\n').find(l => /^\s*scp .*infra\//.test(l)) ?? '';
    assert.deepEqual([...scp.matchAll(/infra\/([\w.-]+)/g)].map(m => m[1]).sort(), MACHINE_FILES);
  });

  it('--init: PROXY_NETWORK found before the server starts, the site installed after', () => {
    const r = dryRun(['--init', '--image', 'local']);
    assert.equal(r.status, 0, r.stderr);
    const at = (/** @type {string} */ s) => r.stdout.indexOf(s);
    assert.ok(at('infra/caddy.sh network') > 0 && at('infra/caddy.sh network') < at('infra/deploy.sh '), r.stdout);
    assert.ok(at('infra/deploy.sh ') < at('infra/caddy.sh install'), r.stdout);
  });
});

describe('pnpm deploy:prod --check, run on the machine', () => {
  const SERVER = 'server|slopesque-server|23100/tcp|proxy,slopesque_default';

  it('changes nothing in infra/: the scripts are read from the temporary folder', () => {
    const { status, out, infra } = onMachine(['--check'], { containers: [SERVER, ...DATA_SERVICES] });
    assert.equal(status, 0, out);
    assert.equal(readFileSync(join(infra, 'docker-compose.prod.yml'), 'utf8'), OLD);
    assert.deepEqual(readdirSync(infra).sort(), ['.env', 'docker-compose.prod.yml']); // nothing added either
  });

  it('reports the exposure: the server on the proxy’s network only, the data services on no port', () => {
    const { out } = onMachine(['--check'], { containers: [SERVER, ...DATA_SERVICES] });
    assert.match(out, /Exposition : le serveur sur le réseau du proxy proxy seulement, aucun port sur la machine/);
    assert.match(out, /✓ slopesque-server : aucun port publié : joignable sur le réseau proxy seulement/);
    assert.match(out, /✓ slopesque-redis-1 : aucun port publié \(réseau interne\)/);
    assert.match(out, /PUBLIC_URL de la machine : https:\/\/slopesque\.example\.test/);
  });

  it('before the migration: the host port still published is a warning, not a failure', () => {
    const before = 'server|slopesque-server|127.0.0.1:23180->23100/tcp|proxy,slopesque_default';
    const { status, out } = onMachine(['--check'], { containers: [before, ...DATA_SERVICES] });
    assert.equal(status, 0, out);
    assert.match(out, /⚠ slopesque-server : port publié 127\.0\.0\.1:23180->23100\/tcp : aucun attendu/);
  });

  it('fails when a data service publishes a port', () => {
    const open = 'postgres|slopesque-postgres-1|0.0.0.0:5432->5432/tcp|slopesque_default';
    const { status, out } = onMachine(['--check'], { containers: [SERVER, open] });
    assert.equal(status, 1, out);
    assert.match(out, /✖ slopesque-postgres-1 : port publié/);
  });

  it('says so on a machine without infra/.env yet', () => {
    const { status, out } = onMachine(['--check'], { infraEnv: null });
    assert.match(out, /Exposition : pas encore de infra\/\.env/);
    assert.match(out, /PUBLIC_URL de la machine : \(pas encore de infra\/\.env\)/);
    assert.equal(status, 0, out);
  });
});

describe('pnpm deploy:prod, run on the machine', () => {
  const after = ['server|slopesque-server|23100/tcp|proxy,slopesque_default', ...DATA_SERVICES];
  /** @param {string[][]} calls */
  const compose = calls => calls.filter(c => c[0] === 'compose');

  it('writes the machine files, starts the stack on the proxy’s network and checks it inside the container', () => {
    const { status, out, calls, infra } = onMachine(['--image', '1.2.3'], { containers: after });
    assert.equal(status, 0, out);
    for (const f of MACHINE_FILES)
      assert.equal(readFileSync(join(infra, f), 'utf8'), readFileSync(join(INFRA, f), 'utf8'));
    const up = compose(calls).find(c => c.includes('up'));
    assert.ok(up?.includes('docker-compose.proxy.yml') && !up.includes('docker-compose.port.yml'), up?.join(' '));
    assert.match(out, /✓ serveur en bonne santé/);
    assert.match(out, /✓ slopesque-server : aucun port publié/);
  });

  it('--books: the server recreated with BOOKS_PUBLIC_URL, then both Caddy blocks on the container, Caddy reloaded', () => {
    const { status, out, calls, infra, sites } = onMachine(['--books', '--image', '1.2.3'], {
      containers: after,
      bundle: { 'books.env': 'BOOKS_PUBLIC_URL=https://livres.example.test\n' },
    });
    assert.equal(status, 0, out);
    assert.match(readFileSync(join(infra, '.env'), 'utf8'), /^BOOKS_PUBLIC_URL=https:\/\/livres\.example\.test$/m);
    const site = readFileSync(join(sites, 'slopesque.caddyfile'), 'utf8');
    assert.equal(site.match(/reverse_proxy slopesque-server:23100/g)?.length, 2, site);
    const up = calls.findIndex(c => c[0] === 'compose' && c.includes('up')),
      reload = calls.findIndex(c => c.includes('reload'));
    assert.ok(up >= 0 && reload > up, 'the server recreated first, then Caddy reloaded');
  });
});
