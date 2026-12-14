// What the book benches (book-*.mjs) share: the browsers (Chromium and Firefox), the figures, the options.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, firefox } from 'playwright';

export const BROWSERS = { chromium, firefox };

/** The browsers asked by `--browser chromium|firefox` (both by default). */
export function browsersAsked(argv = process.argv) {
  const i = argv.indexOf('--browser');
  const only = i > 0 ? argv[i + 1] : null;
  return Object.entries(BROWSERS).filter(([name]) => !only || name === only);
}

export const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};

const round = x => Math.round(x * 10) / 10;

/** Median, p95, max and mean of `values`. */
export function stats(values) {
  const v = [...values].sort((a, b) => a - b);
  const at = q => v[Math.min(v.length - 1, Math.floor(q * v.length))];
  return {
    n: v.length,
    median: round(at(0.5)),
    p95: round(at(0.95)),
    max: round(v.at(-1)),
    mean: round(v.reduce((a, b) => a + b, 0) / v.length),
  };
}

/** The resident memory (MB) of a browser started with `userDataDir` and of every process under it (Linux `ps`). */
export function rssMB(userDataDir) {
  const rows = execFileSync('ps', ['-eo', 'pid=,ppid=,rss=,args='], { encoding: 'utf8' })
    .split('\n')
    .map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/))
    .filter(Boolean)
    .map(m => ({ pid: +m[1], ppid: +m[2], rss: +m[3], args: m[4] }));
  const mine = new Set(rows.filter(r => r.args.includes(userDataDir)).map(r => r.pid));
  let grew = true;
  while (grew) {
    grew = false;
    for (const r of rows) {
      if (!mine.has(r.pid) && mine.has(r.ppid)) {
        mine.add(r.pid);
        grew = true;
      }
    }
  }
  return Math.round(rows.filter(r => mine.has(r.pid)).reduce((a, r) => a + r.rss, 0) / 1024);
}

/** A browser started on its own profile folder (for `rssMB`): `{ browser, context, dir, close }`. */
export async function launchProfiled(type, contextOptions = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'book-bench-'));
  const context = await type.launchPersistentContext(dir, contextOptions);
  return {
    context,
    dir,
    rss: () => rssMB(dir),
    close: async () => {
      await context.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
