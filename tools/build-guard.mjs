// @ts-check
// `pnpm build` refuses to run beside a `pnpm dev` of the same folder: both write the packages' dist (the dev's
// watchers rebuild what the build rewrites) and each reads the other's half-written files: the build fails on a
// missing export, the dev's server on a half-written package. Stop the dev (Ctrl+C), build, then start it again.
import { pathToFileURL } from 'node:url';
import { DEV_MARK, runningDev } from './dev-mark.mjs';

/**
 * The refusal message when a `pnpm dev` runs in this folder, null when the build may go on.
 * @param {string} [mark] the dev's mark file
 */
export function guard(mark = DEV_MARK) {
  const pid = runningDev(mark);
  if (!pid) return null;
  return `\`pnpm dev\` tourne dans ce dossier (pid ${pid}) : arrête-le (Ctrl+C dans son terminal), lance \`pnpm build\`, puis relance \`pnpm dev\`. Les deux réécrivent les mêmes paquets (dist/) et se liraient à moitié écrits.`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const refusal = guard();
  if (refusal) {
    console.error(refusal);
    process.exit(1);
  }
}
