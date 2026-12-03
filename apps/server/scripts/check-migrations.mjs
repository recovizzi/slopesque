// The schema and its migrations agree (openspec add-stickers-app, repo-and-secrets « Aucune migration oubliée »):
// drizzle-kit generates from src/db/schema.ts into a temporary copy of drizzle/ — the real folder is never touched —
// and the check fails when a migration would come out of it, or when drizzle-kit asks a question (a column renamed?),
// which it cannot without a terminal. drizzle-kit answers 0 even when it fails: its output and the copy are read,
// not its exit code. `pnpm db:check`; run by the server's lint, so by `pnpm check` and the CI. No database needed.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const server = join(dirname(fileURLToPath(import.meta.url)), '..');
const real = join(server, 'drizzle');
const NOTHING = 'No schema changes, nothing to migrate';

/** Every file under `dir`, relative to it, with its content: what drizzle-kit may have added or changed. */
const files = dir =>
  new Map(
    readdirSync(dir, { recursive: true })
      .map(String)
      .filter(f => statSync(join(dir, f)).isFile())
      .map(f => [f, readFileSync(join(dir, f), 'utf8')]),
  );

const work = mkdtempSync(join(tmpdir(), 'slopesque-migrations-'));
try {
  const copy = join(work, 'drizzle');
  cpSync(real, copy, { recursive: true });
  const bin = join(server, 'node_modules/drizzle-kit/bin.cjs'); // not in the package's exports
  // drizzle-kit reads --out relative to the working directory (an absolute path is prefixed with « ./ »)
  const run = spawnSync(
    process.execPath,
    [bin, 'generate', '--dialect', 'postgresql', '--schema', './src/db/schema.ts', '--out', relative(server, copy)],
    { cwd: server, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 },
  );
  const said = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  const before = files(real),
    after = files(copy);
  const changed = [...after].filter(([f, text]) => before.get(f) !== text).map(([f]) => f);
  if (run.error || !said.includes(NOTHING) || changed.length) {
    console.error(said.trim());
    if (run.error) console.error(run.error.message);
    if (changed.length) console.error(`\nWould be written: ${changed.join(', ')}`);
    console.error(
      '\nsrc/db/schema.ts has changed without its migration: run « pnpm db:generate » and commit drizzle/.',
    );
    process.exitCode = 1;
  } else console.log('Migrations: the schema and drizzle/ agree.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
