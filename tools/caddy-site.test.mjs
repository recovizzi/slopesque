// @ts-check
// `pnpm test:tools`: Slopesque's site in Caddy as `pnpm deploy:prod` writes it (tools/caddy-site.mjs) from
// infra/Caddyfile.template, with and without the published books' block, and `--books --dry-run` end to end.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { caddySite, httpsHost } from './caddy-site.mjs';

const ROOT = join(import.meta.dirname, '..');
const template = readFileSync(join(ROOT, 'infra/Caddyfile.template'), 'utf8');

describe('caddySite', () => {
  it("writes Slopesque's block alone without --books", () => {
    const site = caddySite(template, { domain: 'slopesque.example.test', booksDomain: null });
    assert.match(site, /^slopesque\.example\.test \{$/m);
    assert.match(site, /max_size 40MB/);
    assert.doesNotMatch(site, /books:|BOOKS_DOMAIN|respond @write|1KB/);
  });

  it("adds the books' block: read only, no body, the same upstream", () => {
    const site = caddySite(template, { domain: 'slopesque.example.test', booksDomain: 'livres.example.test' });
    const books = site.slice(site.indexOf('livres.example.test {'));
    assert.match(books, /@write not method GET HEAD\n\trespond @write 405/);
    assert.match(books, /max_size 1KB/);
    assert.match(books, /reverse_proxy \{\{UPSTREAM\}\}/);
    assert.doesNotMatch(site, /\{\{(BOOKS_)?DOMAIN\}\}|# books:(begin|end)/);
  });

  it('refuses the same domain for both, and a template without the books block', () => {
    assert.throws(
      () => caddySite(template, { domain: 'a.example.test', booksDomain: 'A.example.test' }),
      /autre domaine/,
    );
    assert.throws(
      () => caddySite('{{DOMAIN}} {\n}\n', { domain: 'a.example.test', booksDomain: null }),
      /bloc des livres/,
    );
  });

  it('reads an https origin only', () => {
    assert.equal(httpsHost('https://livres.example.test'), 'livres.example.test');
    for (const bad of ['http://livres.example.test', 'https://livres.example.test/x', '', 'livres.example.test'])
      assert.equal(httpsHost(bad), null, bad);
  });
});

describe('pnpm deploy:prod --books --dry-run', () => {
  /** @param {string[]} args @param {Record<string, string>} env */
  const deploy = (args, env = {}) =>
    spawnSync(process.execPath, [join(ROOT, 'tools/deploy.mjs'), '--dry-run', '--image', 'local', ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        DEPLOY_SSH_HOST: 'machine.test',
        DEPLOY_USER: 'deploy',
        PROD_PUBLIC_URL: 'https://slopesque.example.test',
        PROD_BOOKS_URL: 'https://livres.example.test',
        ...env,
      },
    });

  it("puts BOOKS_PUBLIC_URL in the machine's .env, restarts the server, then writes the site with both blocks", () => {
    const r = deploy(['--books']);
    assert.equal(r.status, 0, r.stderr);
    const out = r.stdout;
    const env = out.indexOf('< "$D/books.env"'),
      restart = out.indexOf('deploy.sh slopesque-server:local'),
      caddy = out.indexOf('caddy.sh install');
    assert.ok(env > 0 && env < restart && restart < caddy, out);
    assert.match(out, /grep -v "\^BOOKS_PUBLIC_URL=" \.env/);
    assert.match(out, /^slopesque\.example\.test \{$/m);
    assert.match(out, /^livres\.example\.test \{$/m);
    assert.match(out, /fichiers : books\.env, .*site\.caddyfile/);
  });

  it('refuses a books address that is not an https origin', () => {
    const r = deploy(['--books'], { PROD_BOOKS_URL: 'http://livres.example.test' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /PROD_BOOKS_URL \(https:\/\/domaine-des-livres, sans chemin\)/);
  });

  it("--check shows the machine's BOOKS_PUBLIC_URL, every block's upstream and the exposure", () => {
    const r = deploy(['--check', '--books']);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /BOOKS_PUBLIC_URL de la machine/);
    assert.match(r.stdout, /sh -s check .*< "\$D\/caddy\.sh"/);
    assert.match(r.stdout, /sh -s exposure.*< "\$D\/compose\.sh"/);
    assert.doesNotMatch(r.stdout, /books\.env|caddy\.sh install/);
  });
});
