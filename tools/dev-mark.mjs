// @ts-check
// The mark of a running `pnpm dev` in this folder: its pid, in node_modules/.cache (ignored, per checkout), written by
// dev.mjs and read by build-guard.mjs.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './env.mjs';

export const DEV_MARK = join(ROOT, 'node_modules/.cache/slopesque-dev.pid');

/**
 * The pid of the `pnpm dev` that left this mark, if it still runs; null otherwise (no mark, or one left by a dev that
 * was killed).
 * @param {string} mark
 */
export function runningDev(mark = DEV_MARK) {
  if (!existsSync(mark)) return null;
  const pid = Number(readFileSync(mark, 'utf8').trim());
  if (!Number.isInteger(pid) || pid <= 0) return null;
  try {
    process.kill(pid, 0);
    return pid;
  } catch {
    return null;
  }
}
