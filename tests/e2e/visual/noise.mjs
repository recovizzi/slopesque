// The noise of two runs of the same code: the union of the red (differing) pixels of several folders of difference
// pictures (compare-shots.mjs --out), one mask per screen, given to compare-shots.mjs --ignore.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

/** Writes into `out` one mask per screen, from the difference folders `dirs` (missing ones skipped); its count. */
export function mergeNoise(out, dirs) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  dirs = dirs.filter(d => fs.existsSync(d));
  const names = new Set(dirs.flatMap(d => fs.readdirSync(d).filter(f => f.endsWith('.png'))));
  for (const n of names) {
    let acc = null;
    for (const d of dirs) {
      if (!fs.existsSync(path.join(d, n))) continue;
      const img = PNG.sync.read(fs.readFileSync(path.join(d, n)));
      if (!acc) {
        acc = new PNG({ width: img.width, height: img.height });
        acc.data.fill(255);
      }
      if (img.width !== acc.width || img.height !== acc.height) continue;
      for (let i = 0; i < img.data.length; i += 4)
        if (img.data[i] === 255 && img.data[i + 1] === 0 && img.data[i + 2] === 0) {
          acc.data[i + 1] = 0;
          acc.data[i + 2] = 0;
        }
    }
    fs.writeFileSync(path.join(out, n), PNG.sync.write(acc));
  }
  return names.size;
}
