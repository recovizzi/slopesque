// @ts-check
// `pnpm deploy:prod [--check] [--init] [--books] [--image local|X.Y.Z] [--dry-run]` (`pnpm deploy` is pnpm's own command): the production
// stack on the project's machine (openspec: repo-and-secrets, Déploiement), run by you, from your machine, in a terminal.
// The machine is named only in your .env (git-ignored) and your ~/.ssh/config: DEPLOY_SSH_HOST (an SSH alias),
// DEPLOY_USER (the deploy account), DEPLOY_DIR, PROD_PUBLIC_URL, PROD_BOOKS_URL, DEPLOY_CADDY_DIR. Never in the repository.
// How it reaches the deploy account: directly with your key if it is authorized (as the CI), else through
// `sudo -iu <deploy account>` from your own account (your sudo password, once). A private temporary folder on the
// machine carries the files (secrets read through redirections: never in a command line), removed at the end.
//   --check       nothing changed, nothing written on the machine (the scripts read from the temporary folder): the
//                 reverse proxy (Caddy) and its sites (each upstream: a container's name or not), the stack's exposure
//                 (each container's published ports and networks: none on the host with PROXY_NETWORK), the machine's
//                 PUBLIC_URL and BOOKS_PUBLIC_URL, the containers;
//   --init        once: the machine's infra/.env (random secrets, PROD_PUBLIC_URL in https, TRUST_PROXY, the port on
//                 127.0.0.1 for a Caddy on the host's network, the GIF keys), PROXY_NETWORK when Caddy is on a Docker
//                 network (then no port on the host) and, after the server started, Slopesque's site in Caddy (infra/caddy.sh);
//   --books       Ma Petite Histoire's published books (add-book-app): BOOKS_PUBLIC_URL (PROD_BOOKS_URL, https) in the
//                 machine's infra/.env, the server restarted with it, and Slopesque's site in Caddy written again with the
//                 books' block (infra/Caddyfile.template); with --init on a new machine, both at once;
//   --image X.Y.Z that version's image pulled from GHCR (what the Release workflow deploys); by default the latest
//                 version whose release built the server's image (the tags of this clone, tools/published.mjs); the
//                 image's name from the `origin` remote, as the workflow names it;
//   --image local the server's image built here and sent;
//   --dry-run     what would run on the machine (and the Caddy site), printed: nothing sent, nothing built.
// `pnpm prod:admin <commande>`: an admin command in the server's container (see ADMIN.md).
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { caddySite, httpsHost } from './caddy-site.mjs';
import { readEnv, ROOT } from './env.mjs';
import { githubRepo, latestServerTag, serverImage } from './published.mjs';

const { env } = readEnv();
// the machine's files (infra/), sent at each deploy; the Release workflow sends the same ones (.github/workflows)
const MACHINE_FILES = [
  'docker-compose.prod.yml',
  'docker-compose.proxy.yml',
  'docker-compose.port.yml',
  'compose.sh',
  'deploy.sh',
  'caddy.sh',
];
/** @param {string} k */
const get = k => (process.env[k] || env[k] || '').replace(/\s+#.*$/, '').trim();
const host = get('DEPLOY_SSH_HOST'),
  user = get('DEPLOY_USER'),
  dir = get('DEPLOY_DIR') || 'slopesque';
const caddyDir = get('DEPLOY_CADDY_DIR') || '~/projects/caddy-reverse-proxy/caddyfiles';
if (!host || !user) {
  console.error('Il manque DEPLOY_SSH_HOST (ton alias SSH) ou DEPLOY_USER (le compte de déploiement) dans ton .env.');
  process.exit(1);
}
/** @param {string} msg @returns {never} */
const fail = msg => {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
};
/** @param {unknown} s */
const quote = s => `'${String(s).replace(/'/g, `'"'"'`)}'`;
/** @param {string} cmd @param {string[]} args @param {import('node:child_process').SpawnSyncOptions} [opts] */
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.status !== 0) fail(`échec : ${cmd} ${args.join(' ')}`);
  return r;
};

const dry = process.argv.includes('--dry-run'); // what would run on the machine, printed; nothing sent, nothing built
// ---- how to reach the deploy account: directly (its key), or through sudo from my own account
const direct = dry
  ? false
  : spawnSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-l', user, host, 'true'], { stdio: 'ignore' })
      .status === 0;
const login = direct ? ['-l', user, host] : [host];
if (
  !dry &&
  !direct &&
  spawnSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', host, 'true'], { stdio: 'ignore' }).status !== 0
)
  fail('connexion SSH impossible (DEPLOY_SSH_HOST, ~/.ssh/config)');
if (!dry && !direct && !process.stdin.isTTY)
  fail(
    `passage par « sudo -iu ${user} » : lance la commande dans un terminal (ton mot de passe sudo est demandé une fois)`,
  );
console.log(
  direct
    ? `Connexion directe en ${user}.`
    : `Connexion avec ton compte, puis « sudo -iu ${user} » (ton mot de passe sudo, une fois).`,
);

// ---- pnpm prod:admin
if (process.argv[2] === 'admin') {
  const args = process.argv.slice(3).map(quote).join(' ');
  if (!args) fail('Usage : pnpm prod:admin <commande> [options] (pnpm prod:admin help pour la liste)');
  // the server's container found by its compose labels: the same whatever compose files the machine runs
  const inner = `c=$(docker ps -q --filter label=com.docker.compose.project=slopesque --filter label=com.docker.compose.service=server); [ -n "$c" ] || { echo "✖ le serveur ne tourne pas sur la machine"; exit 1; }; docker exec -i "$c" admin ${args}`;
  run('ssh', ['-t', '-q', ...login, direct ? inner : `sudo -iu ${user} sh -c ${quote(inner)}`]);
  process.exit(0);
}

const argv = process.argv.slice(2);
/** @param {string} n */
const flag = n => argv.includes(`--${n}`);
const check = flag('check'),
  init = flag('init'),
  books = flag('books') && !check;
/** @param {string[]} a */
const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' }).stdout?.trim() ?? '';
const image = check ? '' : argv.includes('--image') ? argv[argv.indexOf('--image') + 1] : latestServer();
if (!check && image !== 'local' && !/^v?\d+\.\d+\.\d+$/.test(image)) fail(`--image ${image} : local ou X.Y.Z`);

/** The latest version whose release built the server's image, among this clone's tags. */
function latestServer() {
  const tags = git('tag', '--list', 'v*.*.*', '--sort=-v:refname').split('\n');
  const latest = latestServerTag(tags, tag => git('tag', '--list', '--format=%(contents)', tag));
  if (!latest)
    fail(
      "aucune version publiée du serveur dans les tags de ce dépôt (git fetch --tags ?) : --image local pour l'image construite ici, ou --image X.Y.Z",
    );
  console.log(`→ la dernière version publiée du serveur : ${latest} (--image local pour l'image construite ici)`);
  return latest.slice(1);
}

// ---- the bundle, prepared here
const bundle = mkdtempSync(join(tmpdir(), 'slopesque-deploy-'));
/** @param {string} name @param {string} text @param {number} [mode] */
const put = (name, text, mode = 0o600) => writeFileSync(join(bundle, name), text, { mode });
for (const f of MACHINE_FILES) put(f, readFileSync(join(ROOT, 'infra', f), 'utf8'));
let tag = '';
if (!check) {
  const url = get('PROD_PUBLIC_URL');
  if ((init || books) && !httpsHost(url))
    fail('PROD_PUBLIC_URL (https://ton-domaine, sans chemin) manque dans ton .env');
  const booksUrl = get('PROD_BOOKS_URL');
  if (books && !httpsHost(booksUrl))
    fail('PROD_BOOKS_URL (https://domaine-des-livres, sans chemin) manque dans ton .env');
  if (books) put('books.env', `BOOKS_PUBLIC_URL=${booksUrl}\n`);
  if (init || books) {
    const template = readFileSync(join(ROOT, 'infra/Caddyfile.template'), 'utf8');
    try {
      put(
        'site.caddyfile',
        caddySite(template, { domain: new URL(url).host, booksDomain: books ? new URL(booksUrl).host : null }),
      );
    } catch (e) {
      fail(/** @type {Error} */ (e).message);
    }
  }
  if (init) {
    /** @param {number} n */
    const secret = n => randomBytes(n).toString('base64url'),
      chrome = readFileSync(join(ROOT, 'apps/extension/extension-id.txt'), 'utf8').trim();
    put(
      'machine.env',
      `# Slopesque on this machine (written once by \`pnpm deploy:prod --init\`; never in the repository). No backup.
# the server's port on the machine, only without PROXY_NETWORK (Caddy on the host's network): on 127.0.0.1 alone; with
# PROXY_NETWORK (added below when Caddy is on a Docker network), no port on the machine at all
PUBLIC_PORT=23180
PUBLIC_BIND=127.0.0.1
PUBLIC_URL=${url}
ALLOW_INSECURE=false
ALLOWED_ORIGINS=chrome-extension://${chrome},moz-extension://*
TRUST_PROXY=true
CODE_HMAC_SECRET=${secret(48)}
POSTGRES_PASSWORD=${secret(24)}
RUSTFS_SECRET_KEY=${secret(24)}
STORAGE_QUOTA_GB=50
KLIPY_API_KEY=${get('KLIPY_API_KEY')}
GIPHY_API_KEY=${get('GIPHY_API_KEY')}
KLIPY_API_KEY_WITH_AD=${get('KLIPY_API_KEY_WITH_AD')}
`,
    );
  }
  if (image === 'local' && dry) tag = 'slopesque-server:local-<commit>';
  else if (image === 'local') {
    const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
    tag = `slopesque-server:local-${sha}`;
    console.log(`→ image du serveur construite ici : ${tag}`);
    run('docker', ['build', '-q', '-t', tag, '-f', 'apps/server/Dockerfile', '.'], {
      cwd: ROOT,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    run('sh', ['-c', `docker save ${tag} | gzip -1 > ${quote(join(bundle, 'image.tar.gz'))}`]);
  } else {
    const repo = githubRepo(git('remote', 'get-url', 'origin'));
    if (!repo) fail("le remote origin ne nomme pas un dépôt GitHub : impossible de nommer l'image du serveur sur GHCR");
    tag = `${serverImage(repo)}:${image.replace(/^v/, '')}`;
  }
}

// ---- what runs there: the deploy account's commands, the files read through redirections
const remoteDir = `/tmp/slopesque-deploy-${randomBytes(4).toString('hex')}`;
const infra = `~/${dir}/infra`;
const lines = [
  '#!/bin/sh',
  'set -eu',
  `D=${remoteDir}`,
  'trap \'rm -rf "$D"\' EXIT',
  ...(direct ? ['as_() { sh -c "$1"; }'] : ['sudo -v', `as_() { sudo -iu ${user} sh -c "$1"; }`]),
  `as_ 'docker info --format "docker {{.ServerVersion}}" > /dev/null'`,
];
if (check)
  // read only: the scripts run from the temporary folder (sh -s, on stdin), the machine's infra/ left as it is; a
  // broken site or a data service on a port fails the check, after the rest is shown
  lines.push(
    'bad=0',
    `as_ 'sh -s check ${caddyDir}' < "$D/caddy.sh" || bad=1`,
    `as_ 'if cd ${infra} 2>/dev/null && test -f .env; then sh -s exposure; else echo "Exposition : pas encore de infra/.env"; fi' < "$D/compose.sh" || bad=1`,
    `as_ 'u=$(grep -E "^PUBLIC_URL=" ${infra}/.env 2>/dev/null | cut -d= -f2-); echo "PUBLIC_URL de la machine : \${u:-(pas encore de infra/.env)}"; b=$(grep -E "^BOOKS_PUBLIC_URL=" ${infra}/.env 2>/dev/null | cut -d= -f2-); echo "BOOKS_PUBLIC_URL de la machine : \${b:-(aucune : publication des livres désactivée)}"; echo "conteneurs :"; docker ps --format "  {{.Names}}  ({{.Image}})"'`,
    'exit $bad',
  );
else {
  lines.push(
    `as_ 'mkdir -p ${infra}'`,
    `for f in ${MACHINE_FILES.join(' ')}; do as_ "cat > ${infra}/$f" < "$D/$f"; done`,
  );
  if (init)
    lines.push(
      `as_ 'cd ${infra} && if [ -f .env ]; then cat > /dev/null; echo "infra/.env déjà là : gardé tel quel"; else umask 077 && cat > .env && echo "infra/.env écrit (secrets tirés au hasard)"; fi' < "$D/machine.env"`,
      `as_ 'sh ${infra}/caddy.sh network ${caddyDir} ${infra}/.env'`,
    );
  if (image === 'local')
    lines.push(
      'echo "→ chargement de l\'image sur la machine"',
      `as_ 'gunzip | docker load > /dev/null' < "$D/image.tar.gz"`,
    );
  if (books)
    lines.push(
      `as_ 'cd ${infra} && test -f .env || { echo "infra/.env absent : lance --init en premier"; exit 1; }; umask 077 && { grep -v "^BOOKS_PUBLIC_URL=" .env; cat; } > .env.new && mv .env.new .env && echo "BOOKS_PUBLIC_URL dans infra/.env"' < "$D/books.env"`,
    );
  lines.push(`as_ 'sh ${infra}/deploy.sh ${tag}${image === 'local' ? '' : ' pull'}'`);
  if (init || books) lines.push(`as_ 'sh ${infra}/caddy.sh install ${caddyDir} ${infra}/.env' < "$D/site.caddyfile"`);
}
put('run.sh', `${lines.join('\n')}\n`, 0o700);

if (dry) {
  console.log(
    `\n--- run.sh (sur la machine)\n${readFileSync(join(bundle, 'run.sh'), 'utf8')}${init || books ? `--- site.caddyfile\n${readFileSync(join(bundle, 'site.caddyfile'), 'utf8')}` : ''}--- fichiers : ${spawnSync('ls', [bundle], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean).join(', ')}`,
  );
  rmSync(bundle, { recursive: true, force: true });
  process.exit(0);
}
// ---- sent, run in one session, removed
try {
  console.log('→ envoi sur la machine');
  run('ssh', ['-o', 'BatchMode=yes', ...login, `umask 077 && mkdir ${remoteDir}`]);
  run('scp', [
    '-q',
    '-o',
    'BatchMode=yes',
    ...(direct ? ['-o', `User=${user}`] : []),
    ...[
      'run.sh',
      ...MACHINE_FILES,
      ...(init && !check ? ['machine.env'] : []),
      ...((init || books) && !check ? ['site.caddyfile'] : []),
      ...(books ? ['books.env'] : []),
      ...(image === 'local' && !check ? ['image.tar.gz'] : []),
    ].map(f => join(bundle, f)),
    `${host}:${remoteDir}/`,
  ]);
  run('ssh', ['-t', '-q', ...login, `sh ${remoteDir}/run.sh`]); // -q: no « Connection to <address> closed »
} finally {
  rmSync(bundle, { recursive: true, force: true });
}
console.log(
  check
    ? "\n✓ Vérification faite (rien n'a changé)."
    : `\n✓ Déployé : ${tag}. Vérifie ${get('PROD_PUBLIC_URL') || "l'adresse publique"}/api/health.`,
);
