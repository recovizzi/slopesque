// The e2e suites, in the order they run (each starts its own server and room: none depends on another), their named
// step sets, and how one is run from another script (all.mjs, visual/visual.mjs record): its output echoed or not, its
// checks counted.
import { spawn } from 'node:child_process';
import path from 'node:path';

export const SUITES = ['run', 'polls', 'proposals', 'cards', 'holdem', 'coinche', 'decks', 'draw', 'book'];

/** Named sets of steps for the suites that have a step filter (steps.mjs): in a set, a suite it names runs those steps
 *  alone (`--only`), every other suite whole (`node all.mjs --set <name>`). `smoke`: the book's short pass, run by the
 *  CI on every pull request and push — a book made, written in the studio, its preview, its outputs, published; the
 *  whole book suite, its lab with it, runs on demand and in the full gate before every release (RELEASE.md). */
export const STEP_SETS = {
  smoke: { book: ['firstBooks', 'studio', 'preview', 'outputs', 'publish'] },
};

/** The arguments `suite` gets in the set `set` (none without a set or for a suite the set does not name). */
export function setArgs(set, suite) {
  if (set && !STEP_SETS[set]) throw new Error(`unknown step set « ${set} » — the sets: ${Object.keys(STEP_SETS)}`);
  const steps = set ? STEP_SETS[set][suite] : undefined;
  return steps ? ['--only', steps.join(',')] : [];
}

const E2E = import.meta.dirname;

/** The checks a suite's output reports (wait.mjs `check`: a line starting with ✓ or ✗). */
export function tally(text) {
  const [passed, failed] = [/^✓/gm, /^✗/gm].map(re => (text.match(re) ?? []).length);
  return { passed, failed };
}

/** Runs `<suite>.mjs` in its own Node process; resolves with its exit status, its whole output (stdout and stderr, in
 *  the order they came) and its checks. `echo`: its output shown as it comes; `args`: given to the suite (`--only
 *  <step>` for book.mjs and draw.mjs: steps.mjs). */
export function runSuite(suite, { env = process.env, echo = false, args = [] } = {}) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(E2E, `${suite}.mjs`), ...args], { cwd: E2E, env });
    let text = '';
    for (const [from, to] of [
      [child.stdout, process.stdout],
      [child.stderr, process.stderr],
    ]) {
      from.setEncoding('utf8'); // a character split between two chunks stays whole
      from.on('data', chunk => {
        text += chunk;
        if (echo) to.write(chunk);
      });
    }
    child.on('error', error => resolve({ status: 1, text: `${text}${error}\n`, ...tally(text) }));
    child.on('close', (code, signal) => resolve({ status: code ?? (signal ? 1 : 0), text, ...tally(text) }));
  });
}
