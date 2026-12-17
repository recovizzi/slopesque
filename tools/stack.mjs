// @ts-check
// `pnpm stack:up` / `stack:down` / `stack:logs`: the production stack (infra/docker-compose.prod.yml) on this machine's
// Docker, built from the sources, its server on the host's port PUBLIC_PORT (infra/docker-compose.port.yml: never a
// proxy's network here). infra/.env (git-ignored) is written once with random secrets if missing.
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './env.mjs';

// the e2e suites against this stack (tests/e2e/server.mjs, E2E_STACK=1) name the same files
const STACK_FILES = ['docker-compose.prod.yml', 'docker-compose.port.yml'];
const envFile = join(ROOT, 'infra/.env'),
  cmd = process.argv[2] ?? 'up';
// the published books on a second origin of the same server (add-book-app): 127.0.0.1 next to localhost, no DNS
const BOOKS_LINES = `# Ma Petite Histoire's published books: a second origin of the same server, no DNS nor Caddy
BOOKS_PUBLIC_URL=http://127.0.0.1:23180
`;
if (!existsSync(envFile)) {
  /** @param {number} n */
  const secret = n => randomBytes(n).toString('base64url');
  writeFileSync(
    envFile,
    `# Production stack on this machine (git-ignored). Written by \`pnpm stack:up\` with random secrets.
PUBLIC_PORT=23180
PUBLIC_URL=http://localhost:23180
${BOOKS_LINES}# without a domain (http to a public address): ALLOW_INSECURE=true, and the panel says « Connexion non chiffrée »
ALLOW_INSECURE=false
# on this machine only: any extension, the published one and « Slopesque (dev) » (Chrome ids it by its folder)
ALLOWED_ORIGINS=chrome-extension://*,moz-extension://*
CODE_HMAC_SECRET=${secret(48)}
POSTGRES_PASSWORD=${secret(24)}
RUSTFS_SECRET_KEY=${secret(24)}
STORAGE_QUOTA_GB=50
TRUST_PROXY=false
KLIPY_API_KEY=
GIPHY_API_KEY=
KLIPY_API_KEY_WITH_AD=
`,
    { mode: 0o600 },
  );
  console.log('infra/.env écrit (secrets tirés au hasard).');
} else if (!/^BOOKS_PUBLIC_URL=/m.test(readFileSync(envFile, 'utf8'))) {
  appendFileSync(envFile, `\n${BOOKS_LINES}`);
  console.log('infra/.env : BOOKS_PUBLIC_URL ajouté (les livres publiés sur http://127.0.0.1:23180).');
}
/** @param {string[]} a */
const compose = (...a) =>
  spawnSync(
    'docker',
    ['compose', ...STACK_FILES.flatMap(f => ['-f', join(ROOT, 'infra', f)]), '--env-file', envFile, ...a],
    {
      stdio: 'inherit',
    },
  ).status ?? 1;
if (cmd === 'up') {
  const code = compose('up', '-d', '--build', '--wait');
  if (code === 0)
    console.log(
      '\nSlopesque tourne : http://localhost:23180 (port PUBLIC_PORT de infra/.env).\nDans l\'extension : onglet Extension → Serveur → http://localhost:23180\nAdmin : pnpm stack:admin rooms:create --name "Mon salon"\nSauvegardes : aucune.',
    );
  process.exit(code);
}
process.exit(
  cmd === 'down'
    ? compose('down')
    : cmd === 'logs'
      ? compose('logs', '-f', 'server')
      : compose(...process.argv.slice(2)),
);
