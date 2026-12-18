// @ts-check
// `pnpm test:tools`: the machine's deploy (infra/deploy.sh) and its compose files (infra/compose.sh: the proxy's
// network or a port on the host, and what the stack exposes), on the fake docker of tools/infra-fakes.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { DATA_SERVICES, INFRA, runScript, scratchDir, stackPs } from './infra-fakes.mjs';

const scratch = scratchDir();
after(scratch.done);

const PROXIED = 'PUBLIC_PORT=23180\nPUBLIC_BIND=127.0.0.1\nPROXY_NETWORK=proxy\n';
const HOST_PORT = 'PUBLIC_PORT=23180\nPUBLIC_BIND=127.0.0.1\n';
/** The server as docker ps shows it: on the proxy's network without a port, or on 127.0.0.1:23180. */
const SERVER_PROXIED = 'server|slopesque-server|23100/tcp|proxy,slopesque_default';
const SERVER_ON_PORT = 'server|slopesque-server-1|127.0.0.1:23180->23100/tcp|slopesque_default';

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
  /** @param {{ env?: string, health?: number, server?: string }} [o] */
  const deploy = ({ env = PROXIED, health = 0, server = SERVER_PROXIED } = {}) =>
    runScript(
      scratch.dir,
      'deploy.sh',
      [image, 'pull'],
      [
        { has: ['images'], out: `${images}\n` },
        { has: ['exec', '-T', 'server', 'wget'], code: health },
        stackPs([server, ...DATA_SERVICES]),
      ],
      { env, with: ['compose.sh'] },
    );
  /** @param {string[][]} calls */
  const composeCalls = calls => calls.filter(c => c[0] === 'compose');

  it('pulls the image, starts the stack and checks its health inside the server’s container', () => {
    const { status, out, calls } = deploy();
    assert.equal(status, 0, out);
    assert.match(out, /✓ serveur en bonne santé/);
    assert.ok(calls.some(c => c.includes('pull') && c.includes('server')));
    assert.ok(calls.some(c => c.includes('up') && c.includes('--wait')));
    const health = calls.find(c => c.includes('wget'));
    assert.ok(health?.join(' ').endsWith('exec -T server wget -q -O /dev/null http://127.0.0.1:23100/api/health'));
    assert.doesNotMatch(readFileSync(join(INFRA, 'deploy.sh'), 'utf8'), /curl|PUBLIC_PORT/); // no host port needed
  });

  it('with PROXY_NETWORK: the proxy’s compose file, never the host port’s', () => {
    for (const c of composeCalls(deploy().calls)) {
      assert.ok(c.includes('docker-compose.proxy.yml'), c.join(' '));
      assert.ok(!c.includes('docker-compose.port.yml'), c.join(' '));
    }
  });

  it('without PROXY_NETWORK: the host port’s compose file (Caddy on the host’s network)', () => {
    const { status, out, calls } = deploy({ env: HOST_PORT, server: SERVER_ON_PORT });
    assert.equal(status, 0, out);
    for (const c of composeCalls(calls)) {
      assert.ok(c.includes('docker-compose.port.yml'), c.join(' '));
      assert.ok(!c.includes('docker-compose.proxy.yml'), c.join(' '));
    }
    assert.match(out, /✓ slopesque-server-1 : port publié 127\.0\.0\.1:23180->23100\/tcp : la machine seulement/);
  });

  it('shows the exposure once healthy', () => {
    const { out } = deploy();
    assert.match(out, /Exposition : le serveur sur le réseau du proxy proxy seulement/);
    assert.match(out, /✓ slopesque-server : aucun port publié : joignable sur le réseau proxy seulement/);
  });

  it('fails with the server’s logs when it never answers', () => {
    const { status, out, calls, sleeps } = deploy({ health: 1 });
    assert.equal(status, 1, out);
    assert.equal(sleeps.length, 9, 'waited between the 10 tries');
    assert.equal(calls.filter(c => c.includes('wget')).length, 10, 'tried 10 times');
    assert.match(out, /✖ le serveur ne répond pas dans son conteneur/);
    assert.ok(calls.some(c => c.includes('logs') && c.includes('server')));
    assert.ok(!calls.some(c => c[0] === 'rmi'), 'no image removed after a failed deploy');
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

describe('compose.sh exposure', () => {
  /** @param {string} env @param {string} server @param {string[]} [data] */
  const exposure = (env, server, data = DATA_SERVICES) =>
    runScript(scratch.dir, 'compose.sh', ['exposure'], [stackPs([server, ...data])], { env });

  it('with PROXY_NETWORK: the server on that network, no port published anywhere', () => {
    const { status, out } = exposure(PROXIED, SERVER_PROXIED);
    assert.equal(status, 0, out);
    assert.match(
      out,
      /✓ slopesque-server : aucun port publié : joignable sur le réseau proxy seulement ; réseaux proxy/,
    );
    assert.match(out, /✓ slopesque-postgres-1 : aucun port publié \(réseau interne\)/);
    assert.doesNotMatch(out, /[✖⚠]/);
  });

  it('with PROXY_NETWORK, a server still on a host port (before the first deploy that drops it): a warning', () => {
    const { status, out } = exposure(
      PROXIED,
      'server|slopesque-server|127.0.0.1:23180->23100/tcp|proxy,slopesque_default',
    );
    assert.equal(status, 0, out);
    assert.match(
      out,
      /⚠ slopesque-server : port publié 127\.0\.0\.1:23180->23100\/tcp : aucun attendu avec PROXY_NETWORK/,
    );
  });

  it('fails when the server is off the proxy’s network', () => {
    const { status, out } = exposure(PROXIED, 'server|slopesque-server|23100/tcp|slopesque_default');
    assert.equal(status, 1, out);
    assert.match(out, /✖ slopesque-server : pas sur le réseau du proxy proxy/);
  });

  it('fails when a data service publishes a port', () => {
    const { status, out } = exposure(PROXIED, SERVER_PROXIED, [
      'postgres|slopesque-postgres-1|0.0.0.0:5432->5432/tcp, [::]:5432->5432/tcp|slopesque_default',
    ]);
    assert.equal(status, 1, out);
    assert.match(out, /✖ slopesque-postgres-1 : port publié 0\.0\.0\.0:5432->5432\/tcp \[::\]:5432->5432\/tcp/);
  });

  it('without PROXY_NETWORK: the port on 127.0.0.1 passes, on every interface warns, none fails', () => {
    assert.equal(exposure(HOST_PORT, SERVER_ON_PORT).status, 0);
    const wide = exposure(HOST_PORT, 'server|slopesque-server-1|0.0.0.0:23180->23100/tcp, [::]:23180->23100/tcp|x');
    assert.equal(wide.status, 0, wide.out);
    assert.match(wide.out, /⚠ slopesque-server-1 : port publié .* ouvert sur toutes les interfaces/);
    const none = exposure(HOST_PORT, 'server|slopesque-server-1|23100/tcp|slopesque_default');
    assert.equal(none.status, 1, none.out);
    assert.match(none.out, /✖ .* injoignable/);
  });
});

describe('compose.sh <docker compose arguments>', () => {
  /** @param {string} env */
  const compose = env => runScript(scratch.dir, 'compose.sh', ['ps'], [], { env }).calls[0];

  it('passes them on with the files infra/.env asks for', () => {
    assert.deepEqual(compose(PROXIED), [
      'compose',
      '-f',
      'docker-compose.prod.yml',
      '-f',
      'docker-compose.proxy.yml',
      '--env-file',
      '.env',
      'ps',
    ]);
    assert.ok(compose(HOST_PORT).includes('docker-compose.port.yml'));
    assert.ok(compose('PROXY_NETWORK=\n').includes('docker-compose.port.yml'), 'an empty PROXY_NETWORK is none');
  });
});

describe('the compose files', () => {
  const read = (/** @type {string} */ f) => readFileSync(join(INFRA, f), 'utf8');

  it('publish the server’s port in docker-compose.port.yml only, never with the proxy’s network', () => {
    assert.doesNotMatch(read('docker-compose.prod.yml'), /^\s*ports:/m);
    assert.doesNotMatch(read('docker-compose.proxy.yml'), /^\s*ports:/m);
    assert.match(
      read('docker-compose.port.yml'),
      /ports: \['\$\{PUBLIC_BIND:-0\.0\.0\.0\}:\$\{PUBLIC_PORT:-23180\}:23100'\]/,
    );
  });

  it('check the server’s health inside its container', () => {
    assert.match(
      read('docker-compose.prod.yml'),
      /test: \['CMD', 'wget', .*'http:\/\/127\.0\.0\.1:23100\/api\/health'\]/,
    );
  });
});
