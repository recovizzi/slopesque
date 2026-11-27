// Compares two folders of screenshots (the e2e runs' tests/e2e/shots/, before and after a change), pixel by pixel:
// each screen that differs is listed with its count of differing pixels, and its difference is written as a picture
// (the changed pixels in red over the faded screen). Exit code 1 when a screen differs, is missing or was added.
//   node compare-shots.mjs <before> <after> [--out <dir>] [--threshold <0..1>] [--aa] [--ignore <dir> [--grow <px>]]
// --out: where the difference pictures go (default: <after>-diff); --threshold: pixelmatch's colour tolerance
// (default 0: any change counts); --aa: leave out the pixels pixelmatch takes for anti-aliasing (counted by default).
// --ignore: the difference pictures of two runs of the same code (the noise: the room's random key, the time, a random
// deal…); a pixel within --grow px (default 12) of a noisy one is counted apart, and only the others make a screen
// differ.
import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const option = name => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const aa = args.includes('--aa');
if (aa) args.splice(args.indexOf('--aa'), 1);
const threshold = Number(option('--threshold') ?? 0);
const out = option('--out'),
  ignore = option('--ignore'),
  grow = Number(option('--grow') ?? 12);
const [before, after] = args;
if (!before || !after || !Number.isFinite(threshold) || !Number.isInteger(grow)) {
  console.error(
    'usage: node compare-shots.mjs <before> <after> [--out <dir>] [--threshold <0..1>] [--aa] [--ignore <dir> [--grow <px>]]',
  );
  process.exit(2);
}
const diffDir = out ?? `${after.replace(/\/+$/, '')}-diff`;
const pngs = dir => new Set(fs.readdirSync(dir).filter(f => f.endsWith('.png')));
const [a, b] = [pngs(before), pngs(after)];

/** The noisy pixels of a screen (the red ones of its difference picture in --ignore), grown by `grow` px; or null. */
function noise(name, width, height) {
  const file = ignore && path.join(ignore, name);
  if (!file || !fs.existsSync(file)) return null;
  const { data, width: w, height: h } = PNG.sync.read(fs.readFileSync(file));
  if (w !== width || h !== height) return null;
  const red = i => data[i * 4] === 255 && data[i * 4 + 1] === 0 && data[i * 4 + 2] === 0;
  // grown in two passes (rows, then columns): a square of 2 × grow + 1 px around each noisy pixel
  const rows = new Uint8Array(w * h),
    mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0, last = -Infinity; x < w + grow; x++) {
      if (x < w && red(y * w + x)) last = x;
      const at = x - grow;
      if (at >= 0 && at < w && x - last <= 2 * grow) rows[y * w + at] = 1;
    }
  for (let x = 0; x < w; x++)
    for (let y = 0, last = -Infinity; y < h + grow; y++) {
      if (y < h && rows[y * w + x]) last = y;
      const at = y - grow;
      if (at >= 0 && at < h && y - last <= 2 * grow) mask[at * w + x] = 1;
    }
  return mask;
}

let differ = 0,
  same = 0;
const lines = [];
for (const name of [...new Set([...a, ...b])].sort()) {
  if (!a.has(name) || !b.has(name)) {
    lines.push(`✗ ${name}: only in ${a.has(name) ? before : after}`);
    differ++;
    continue;
  }
  const [x, y] = [before, after].map(d => PNG.sync.read(fs.readFileSync(path.join(d, name))));
  if (x.width !== y.width || x.height !== y.height) {
    lines.push(`✗ ${name}: size ${x.width}×${x.height} → ${y.width}×${y.height}`);
    differ++;
    continue;
  }
  const diff = new PNG({ width: x.width, height: x.height });
  const n = pixelmatch(x.data, y.data, diff.data, x.width, x.height, { threshold, includeAA: !aa });
  const mask = n ? noise(name, x.width, x.height) : null;
  let noisy = 0;
  if (mask)
    for (let i = 0; i < mask.length; i++)
      if (mask[i] && diff.data[i * 4] === 255 && diff.data[i * 4 + 1] === 0 && diff.data[i * 4 + 2] === 0) noisy++;
  const real = n - noisy;
  if (n) {
    fs.mkdirSync(diffDir, { recursive: true });
    fs.writeFileSync(path.join(diffDir, name), PNG.sync.write(diff));
  }
  if (!real) {
    same++;
    if (noisy) lines.push(`  ${name}: ${noisy} pixel(s) differ, all in the noise`);
    continue;
  }
  differ++;
  const share = ((100 * real) / (x.width * x.height)).toFixed(3);
  lines.push(`✗ ${name}: ${real} pixel(s) differ (${share} %)${noisy ? `, and ${noisy} in the noise` : ''}`);
}
console.log(lines.join('\n'));
console.log(
  `${same} identical${ignore ? ' (outside the noise)' : ''}, ${differ} different${fs.existsSync(diffDir) ? ` (differences: ${diffDir})` : ''}`,
);
process.exit(differ ? 1 : 0);
