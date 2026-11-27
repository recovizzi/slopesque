// The folder of a recorded run under <out> (`runs`: its DOMs rendered, its noise against the reference). A run's
// basename alone is not enough: several passes are often called alike (`final`, `branch-1`…) and their renders
// overwrote each other, so two different runs were reported « identical ». The name is the run's place on the
// command line, its basename (to read) and a short hash of its full path.
import crypto from 'node:crypto';
import path from 'node:path';

/** `<i>-<basename>-<6 hex of the absolute path>`. */
export function runName(dir, i) {
  const abs = path.resolve(dir);
  const hash = crypto.createHash('sha256').update(abs).digest('hex').slice(0, 6);
  return `${i}-${path.basename(abs)}-${hash}`;
}

/** The names of the runs given, in order (checked by `unique`). */
export const runNames = dirs => unique(dirs.map(runName));

/** The self-check: the names given, or an error if two of them would share a folder. */
export function unique(names) {
  const seen = new Map();
  names.forEach((n, i) => {
    if (seen.has(n)) throw new Error(`runs ${seen.get(n)} and ${i} would share the folder ${n}`);
    seen.set(n, i);
  });
  return names;
}
