// The visual proof of a change, screen by screen (see tests/e2e/README.md, « Preuve visuelle »):
//   record <run>                       runs the e2e suites, keeping each screen's DOM: <run>/{shots,dom,style.css,ref.txt}
//   css <before> <after> --dom <dir>   the same saved DOMs rendered with two builds' CSS (git refs or build folders),
//                                      compared pixel by pixel: a change of the CSS alone must leave every screen identical
//   runs <base>... --new <run>         a change of the markup: the new run against the baseline's, its screenshots and
//                                      its own DOMs rendered with its own CSS, outside the noise of the baseline's runs
// Options: --out <dir> (default tests/e2e/.cache/visual/<command>), --grow <px> (around a noisy pixel, default 12),
// --suites run,polls,… (record: default all eight). Exit code 1 when a screen differs.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cssOf, extensionCss, ROOT } from './builds.mjs';
import { runNames } from './names.mjs';
import { mergeNoise } from './noise.mjs';
import { doms, renderDoms } from './render.mjs';

const E2E = path.join(ROOT, 'tests/e2e');
const SUITES = ['run', 'polls', 'proposals', 'cards', 'holdem', 'coinche', 'decks', 'draw'];
const USAGE = `usage: node visual/visual.mjs record <run> [--suites ${SUITES.join(',')}]
       node visual/visual.mjs css <before> <after> --dom <dir> [--out <dir>]
       node visual/visual.mjs runs <base-run> [<base-run>…] --new <run> [--out <dir>] [--grow <px>]`;

const args = process.argv.slice(2);
const option = name => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const [command] = args.splice(0, 1);
const out = path.resolve(option('--out') ?? path.join(E2E, '.cache/visual', command ?? '')),
  grow = option('--grow'),
  domOpt = option('--dom'),
  fresh = option('--new'),
  suites = (option('--suites') ?? SUITES.join(',')).split(',');
const fail = msg => {
  console.error(msg);
  process.exit(2);
};

/** compare-shots.mjs on two folders of pictures: its report printed, true when every screen is identical. */
function compare(before, after, diff, ignore) {
  const a = ['compare-shots.mjs', before, after, '--out', diff];
  if (ignore) a.push('--ignore', ignore);
  if (ignore && grow) a.push('--grow', grow);
  fs.rmSync(diff, { recursive: true, force: true });
  const r = spawnSync(process.execPath, a, { cwd: E2E, encoding: 'utf8' });
  process.stdout.write(r.stdout + r.stderr);
  if (r.status === 2) fail('compare-shots.mjs refused its arguments');
  return r.status === 0;
}

/** A recorded run's folders, checked; `name`: its own folder under <out> (names.mjs: unique, even for two runs with
 *  the same basename). */
function run(dir, name) {
  const d = path.resolve(dir);
  if (!fs.existsSync(path.join(d, 'shots')))
    fail(`${dir}: not a recorded run (no shots/): node visual/visual.mjs record`);
  return { dir: d, shots: path.join(d, 'shots'), dom: path.join(d, 'dom'), name };
}

async function record() {
  const [dir] = args;
  if (!dir || suites.some(s => !SUITES.includes(s))) fail(USAGE);
  if (!fs.existsSync(path.join(ROOT, 'apps/extension/dist/extension'))) fail('no build: run `pnpm build` first');
  const d = path.resolve(dir);
  for (const sub of ['shots', 'dom']) fs.rmSync(path.join(d, sub), { recursive: true, force: true });
  // the suites add their screenshots to shots/ (only run.mjs empties it): a stale one would be copied into the run
  fs.rmSync(path.join(E2E, 'shots'), { recursive: true, force: true });
  fs.mkdirSync(path.join(E2E, 'shots'));
  fs.mkdirSync(d, { recursive: true });
  const log = path.join(d, 'log.txt');
  fs.writeFileSync(log, '');
  let failed = 0;
  for (const s of suites) {
    console.log(`… ${s}.mjs`);
    const r = spawnSync(process.execPath, [`${s}.mjs`], {
      cwd: E2E,
      env: { ...process.env, E2E_DOM: path.join(d, 'dom') },
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    });
    const text = r.stdout + r.stderr;
    fs.appendFileSync(log, `=== ${s}.mjs (exit ${r.status})\n${text}`);
    const [ok, ko] = [/^✓/gm, /^✗/gm].map(re => (text.match(re) ?? []).length);
    console.log(`${r.status ? '✗' : '✓'} ${s}.mjs: ${ok} passed, ${ko} failed`);
    if (r.status) failed++;
  }
  fs.cpSync(path.join(E2E, 'shots'), path.join(d, 'shots'), {
    recursive: true,
    filter: f => (fs.statSync(f).isDirectory() ? f === path.join(E2E, 'shots') : f.endsWith('.png')),
  });
  fs.writeFileSync(path.join(d, 'style.css'), extensionCss().css);
  const git = (...a) => spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).stdout.trim();
  fs.writeFileSync(path.join(d, 'ref.txt'), `${git('rev-parse', 'HEAD')}\n${git('status', '--short')}\n`);
  console.log(`${doms(path.join(d, 'dom')).length} screens recorded in ${d} (log: log.txt)`);
  if (failed) console.log(`✗ ${failed} suite(s) failed: see log.txt before comparing`);
  return failed === 0;
}

async function css() {
  const [before, after] = args;
  if (!before || !after || !domOpt) fail(USAGE);
  const dom = fs.existsSync(path.join(domOpt, 'dom')) ? path.join(domOpt, 'dom') : domOpt;
  if (!fs.existsSync(dom) || !doms(dom).length) fail(`${domOpt}: no saved DOM (E2E_DOM=<dir>, or record)`);
  const sides = [cssOf(before), cssOf(after)];
  sides.forEach((s, i) => console.log(`${i ? 'after ' : 'before'}: ${s.what}`));
  for (const [i, side] of ['before', 'after'].entries()) {
    const n = await renderDoms(dom, sides[i].css, path.join(out, side));
    console.log(`${n} screens rendered with the CSS ${side}`);
  }
  return compare(path.join(out, 'before'), path.join(out, 'after'), path.join(out, 'diff'));
}

async function runs() {
  if (!args.length || !fresh) fail(USAGE);
  const dirs = [...args, fresh],
    names = runNames(dirs),
    all = dirs.map((d, i) => run(d, names[i]));
  const bases = all.slice(0, -1),
    now = all.at(-1);
  const [base, ...others] = bases;
  /** Compares `pick(base)` with `pick(now)`, outside the noise between `pick(base)` and each other base run. */
  const proof = (label, pick) => {
    console.log(`\n== ${label}: ${base.name} → ${now.name}`);
    const noise = others.map(o => {
      const diff = path.join(out, label, `noise-${o.name}`);
      console.log(`-- the noise: ${base.name} → ${o.name}`);
      compare(pick(base), pick(o), diff);
      return diff;
    });
    const mask = noise.length ? path.join(out, label, 'noise') : undefined;
    if (mask) console.log(`-- ${mergeNoise(mask, noise)} noise masks`);
    else console.log('-- no other base run: no noise mask, every difference counts');
    return compare(pick(base), pick(now), path.join(out, label, 'diff'), mask);
  };
  const shots = proof('shots', r => r.shots);
  const withDom = [...bases, now].filter(r => fs.existsSync(r.dom) && fs.existsSync(path.join(r.dir, 'style.css')));
  if (withDom.length < bases.length + 1) {
    console.log('\n(no saved DOM or style.css in every run: the rendered DOMs are not compared)');
    return shots;
  }
  for (const r of withDom) {
    const n = await renderDoms(r.dom, cssOf(r.dir).css, path.join(out, 'render', r.name));
    console.log(`${n} DOMs of ${r.name} rendered with its own CSS`);
  }
  const rendered = proof('dom', r => path.join(out, 'render', r.name));
  return shots && rendered;
}

const commands = { record, css, runs };
if (!commands[command]) fail(USAGE);
const ok = await commands[command]();
if (command !== 'record') console.log(ok ? '\n✓ identical' : `\n✗ different (pictures in ${out})`);
process.exit(ok ? 0 : 1);
