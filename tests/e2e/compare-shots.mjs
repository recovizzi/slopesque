// Compares two folders of screenshots (the e2e runs' tests/e2e/shots/, before and after a change), pixel by pixel:
// each screen that differs is listed with its count of differing pixels, and its difference is written as a picture
// (the changed pixels in red over the faded screen). Exit code 1 when a screen differs, is missing or was added.
//   node compare-shots.mjs <before> <after> [--out <dir>] [--threshold <0..1>] [--aa]
// --out: where the difference pictures go (default: <after>-diff); --threshold: pixelmatch's colour tolerance
// (default 0: any change counts); --aa: leave out the pixels pixelmatch takes for anti-aliasing (counted by default).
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
const out = option('--out');
const [before, after] = args;
if (!before || !after || !Number.isFinite(threshold)) {
  console.error('usage: node compare-shots.mjs <before> <after> [--out <dir>] [--threshold <0..1>] [--aa]');
  process.exit(2);
}
const diffDir = out ?? `${after.replace(/\/+$/, '')}-diff`;
const pngs = dir => new Set(fs.readdirSync(dir).filter(f => f.endsWith('.png')));
const [a, b] = [pngs(before), pngs(after)];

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
  if (!n) {
    same++;
    continue;
  }
  differ++;
  fs.mkdirSync(diffDir, { recursive: true });
  fs.writeFileSync(path.join(diffDir, name), PNG.sync.write(diff));
  const share = ((100 * n) / (x.width * x.height)).toFixed(3);
  lines.push(`✗ ${name}: ${n} pixel(s) differ (${share} %)`);
}
console.log(lines.join('\n'));
console.log(
  `${same} identical, ${differ} different${differ && fs.existsSync(diffDir) ? ` (differences: ${diffDir})` : ''}`,
);
process.exit(differ ? 1 : 0);
