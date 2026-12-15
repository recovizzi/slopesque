// @ts-check
// `pnpm build` refuses to run beside a `pnpm dev` of the same folder: both write the packages' dist (the dev's
// watchers rebuild what the build rewrites) and each reads the other's half-written files: the build fails on a
// missing export, the dev's server on a half-written package. Stop the dev (Ctrl+C), build, then start it again.
import { runningDev } from './dev-mark.mjs';

const pid = runningDev();
if (pid) {
  console.error(
    `\`pnpm dev\` tourne dans ce dossier (pid ${pid}) : arrête-le (Ctrl+C dans son terminal), lance \`pnpm build\`, puis relance \`pnpm dev\`. Les deux réécrivent les mêmes paquets (dist/) et se liraient à moitié écrits.`,
  );
  process.exit(1);
}
