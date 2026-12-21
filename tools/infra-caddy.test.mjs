// @ts-check
// `pnpm test:tools`: the machine's reverse proxy script (infra/caddy.sh): each site's upstream checked, and the site
// installed on the server's container (PROXY_NETWORK) or on the host's port, on the fake docker of
// tools/infra-fakes.mjs.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { runScript, scratchDir } from './infra-fakes.mjs';

const scratch = scratchDir();
after(scratch.done);

/**
 * Caddy in a container (`mode`: its network mode; `nets`: its networks), its sites mounted from `<dir>/sites`.
 * @param {string} dir @param {{ mode?: string, nets?: string, onNetwork?: string, reload?: number }} [o]
 */
const caddy = (dir, { mode = 'proxy', nets = 'proxy ', onNetwork = 'caddy slopesque-server', reload = 0 } = {}) => [
  { has: ['ps', '--format'], out: 'caddy caddy:2-alpine\n' },
  { has: ['inspect', 'NetworkMode'], out: `${mode}\n` },
  { has: ['inspect', 'NetworkSettings.Networks'], out: `${nets}\n` },
  { has: ['inspect', '.Args'], out: 'caddy run --config /etc/caddy/Caddyfile\n' },
  { has: ['inspect', '.Mounts'], out: `${dir}/sites|/etc/caddy/sites\n` },
  { has: ['network', 'inspect'], out: `${onNetwork} \n` },
  { has: ['exec', 'caddy', 'validate'], code: reload },
  { has: ['exec', 'caddy', 'reload'], code: reload },
];

/** A folder with the sites' folder, `slopesque.caddyfile` in it if given. @param {string} [site] */
function sites(site) {
  const dir = mkdtempSync(join(scratch.dir, 'caddy-'));
  mkdirSync(join(dir, 'sites'));
  if (site !== undefined) writeFileSync(join(dir, 'sites', 'slopesque.caddyfile'), site);
  return dir;
}

describe('caddy.sh check', () => {
  /** @param {string} upstream @param {string} onNetwork @param {string} [books] a second block's upstream @param {string} [mode] */
  function check(upstream, onNetwork, books, mode) {
    const dir = sites(
      `example.test {\n  reverse_proxy ${upstream}\n}\n` +
        (books
          ? `# the books\nlivres.example.test {\n  @write not method GET HEAD\n  reverse_proxy ${books}\n}\n`
          : ''),
    );
    const net = mode === 'host' ? { mode: 'host', nets: 'host ' } : {};
    return runScript(scratch.dir, 'caddy.sh', ['check', join(dir, 'sites')], caddy(dir, { onNetwork, ...net }));
  }

  it('succeeds when every site joins a container named on Caddy’s network', () => {
    const { status, out } = check('slopesque-server:23100', 'caddy slopesque-server');
    assert.match(out, /✓ slopesque\.caddyfile : example\.test → slopesque-server:23100/);
    assert.equal(status, 0, out);
    assert.doesNotMatch(out, /curl/); // the health is checked inside the server's container: no curl on the machine
  });

  it('fails when a site joins a container missing from the network', () => {
    const { status, out } = check('slopesque-server:23100', 'caddy');
    assert.match(out, /✖ slopesque\.caddyfile : example\.test → slopesque-server:23100/);
    assert.equal(status, 1, out);
  });

  it("shows another project's site that joins no container without failing", () => {
    const dir = sites('example.test {\n  reverse_proxy slopesque-server:23100\n}\n');
    writeFileSync(join(dir, 'sites', 'other.caddyfile'), 'other.test {\n  reverse_proxy other-app:3000\n}\n');
    const { status, out } = runScript(
      scratch.dir,
      'caddy.sh',
      ['check', join(dir, 'sites')],
      caddy(dir, { onNetwork: 'caddy slopesque-server' }),
    );
    assert.match(out, /⚠ other\.caddyfile : other\.test → other-app:3000 .*un autre site/);
    assert.match(out, /✓ slopesque\.caddyfile : example\.test → slopesque-server:23100/);
    assert.equal(status, 0, out);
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

  it('lets an upstream on 127.0.0.1 pass only when Caddy runs on the host’s network', () => {
    const host = check('127.0.0.1:23180', '', undefined, 'host');
    assert.match(
      host.out,
      /✓ slopesque\.caddyfile : example\.test → 127\.0\.0\.1:23180 \(Caddy sur le réseau de la machine\)/,
    );
    assert.equal(host.status, 0, host.out);
    assert.equal(check('127.0.0.1:23180', 'caddy slopesque-server').status, 1);
  });
});

describe('caddy.sh install', () => {
  const SITE =
    'example.test {\n\treverse_proxy {{UPSTREAM}}\n}\nlivres.example.test {\n\treverse_proxy {{UPSTREAM}}\n}\n';
  /** @param {string} env @param {Parameters<typeof caddy>[1]} [o] @param {string} [before] the site already there */
  function install(env, o, before) {
    const dir = sites(before);
    const r = runScript(scratch.dir, 'caddy.sh', ['install', join(dir, 'sites'), '.env'], caddy(dir, o), {
      env,
      stdin: SITE,
    });
    let written = null;
    try {
      written = readFileSync(join(dir, 'sites', 'slopesque.caddyfile'), 'utf8');
    } catch {
      /* no site */
    }
    return { ...r, written };
  }
  /** @param {string[][]} calls */
  const reloaded = calls => calls.some(c => c.includes('reload'));

  it('with PROXY_NETWORK: both blocks on the server’s container, Caddy reloaded', () => {
    const { status, out, written, calls } = install('PUBLIC_PORT=23180\nPROXY_NETWORK=proxy\n');
    assert.equal(status, 0, out);
    assert.equal(written?.match(/reverse_proxy slopesque-server:23100/g)?.length, 2, written ?? '');
    assert.doesNotMatch(written ?? '', /127\.0\.0\.1|\{\{UPSTREAM\}\}/);
    assert.ok(reloaded(calls));
  });

  it('refuses a PROXY_NETWORK that is not Caddy’s network, the site unchanged', () => {
    const before = 'example.test {\n\treverse_proxy slopesque-server:23100\n}\n';
    const { status, out, written, calls } = install('PROXY_NETWORK=other\n', {}, before);
    assert.equal(status, 1, out);
    assert.match(out, /PROXY_NETWORK=other .* n'est pas un réseau de Caddy/);
    assert.equal(written, before);
    assert.ok(!reloaded(calls));
  });

  it('refuses a Caddy on a Docker network when infra/.env has no PROXY_NETWORK (127.0.0.1 would be Caddy itself)', () => {
    const { status, out, written } = install('PUBLIC_PORT=23180\n');
    assert.equal(status, 1, out);
    assert.match(out, /infra\/\.env n'a pas PROXY_NETWORK/);
    assert.equal(written, null);
  });

  it('without PROXY_NETWORK, Caddy on the host’s network: the host port on 127.0.0.1', () => {
    const { status, out, written } = install('PUBLIC_PORT=23180\n', { mode: 'host', nets: 'host ' });
    assert.equal(status, 0, out);
    assert.equal(written?.match(/reverse_proxy 127\.0\.0\.1:23180/g)?.length, 2, written ?? '');
  });

  it('puts the site back as it was when Caddy refuses it', () => {
    const before = 'example.test {\n\treverse_proxy slopesque-server:23100\n}\n';
    const { status, out, written } = install('PROXY_NETWORK=proxy\n', { reload: 1 }, before);
    assert.equal(status, 1, out);
    assert.match(out, /Caddy refuse la configuration/);
    assert.equal(written, before);
  });
});
