// @ts-check
// Secret scan (the repository is public): gitleaks if installed, else its Docker image, else a small built-in check
// of the usual key formats. `--staged` scans what is about to be committed (git hook), otherwise the whole history.
import { execFileSync, spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';

const staged = process.argv.includes('--staged');
/** @param {string} cmd */
const has = cmd => spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0;
const IMAGE = 'zricethezav/gitleaks:v8.30.1';

/** @param {string} cmd @param {string[]} args */
function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

if (has('gitleaks'))
  run('gitleaks', ['git', '--redact', '--no-banner', ...(staged ? ['--staged', '--pre-commit'] : []), '.']);
if (has('docker') && spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0) {
  // a worktree's .git is a file pointing into the main repository's .git: both are mounted at their own paths
  const cwd = process.cwd();
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    encoding: 'utf8',
  }).trim();
  // `git commit -a` (and `git commit <file>`) stage into a temporary index named by GIT_INDEX_FILE: the container must
  // read that one (the real index is empty then: « scanned ~0 bytes »), so it is passed in and its folder mounted
  const index = process.env.GIT_INDEX_FILE ? resolve(cwd, process.env.GIT_INDEX_FILE) : null;
  const dirs = new Set([cwd, common, ...(index ? [dirname(index)] : [])]);
  const mounts = [...dirs].filter(p => p === cwd || !p.startsWith(`${cwd}/`)).flatMap(p => ['-v', `${p}:${p}`]);
  run('docker', [
    'run',
    '--rm',
    ...mounts,
    ...(index ? ['-e', `GIT_INDEX_FILE=${index}`] : []),
    '-w',
    cwd,
    IMAGE,
    'git',
    '--redact',
    '--no-banner',
    ...(staged ? ['--staged', '--pre-commit'] : []),
    cwd,
  ]);
}

// fallback: the added lines of the staged diff (or of the whole tree)
const text = staged
  ? execFileSync('git', ['diff', '--cached', '-U0'], { encoding: 'utf8' })
  : execFileSync('git', ['grep', '-I', '-n', '-e', '.', '--', '.'], { encoding: 'utf8', maxBuffer: 1 << 28 });
/** @type {[RegExp, string][]} */
const PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/gh[pousr]_[A-Za-z0-9]{36,}/, 'GitHub token'],
  [/user:\d{6,}:\d+/, 'AMO API key'],
  [
    /(?:secret|password|api[_-]?key|token)\s*[:=]\s*['"]?(?!dev-only-|change-me|<)[A-Za-z0-9_\-+/]{20,}/i,
    'secret-looking value',
  ],
];
const found = [];
for (const line of text.split('\n')) {
  if (staged && !line.startsWith('+')) continue;
  for (const [re, what] of PATTERNS) if (re.test(line)) found.push(`${what}: ${line.slice(0, 80)}…`);
}
if (found.length) {
  console.error(`Secret scan (built-in, gitleaks not found): ${found.length} suspect line(s)\n${found.join('\n')}`);
  process.exit(1);
}
console.log('Secret scan (built-in): nothing found.');
