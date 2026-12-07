// Check 13 of check-source.mjs: the applications mode's boundary (openspec add-personal-apps, « API des applications »).
// The mode (features/apps/) and the shell (app/) share its inner files; every other feature — an app, the chat, the
// sound — reaches it through its public surface only: the app's memory and red dot (apps/api), opening an app with a
// request (apps/open), the catalogue of the apps (apps/catalog) and the checks of their memory (apps/guards); a test
// resets the mode through apps/testing. The store's shape (`scope`, `active`, `launcher`…) is no contract.
import { importsOf } from './draw-boundaries.mjs';

const APPS = 'features/apps';
/** What the other features may import of the mode. */
const PUBLIC = ['api', 'open', 'catalog', 'guards', 'testing'].map(n => `${APPS}/${n}`);
const MAY_REACH_INSIDE = [`${APPS}/`, 'app/'];

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text; `allowed`: { file: why }. */
export function appsBoundaryProblems(files, read, allowed = {}) {
  const out = [],
    used = new Set();
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || MAY_REACH_INSIDE.some(p => f.startsWith(p))) continue;
    for (const { line, target } of importsOf(f, read(f))) {
      if (!target || !(target === APPS || target.startsWith(`${APPS}/`))) continue;
      const bare = target.replace(/\.(tsx?|js)$/, '');
      if (PUBLIC.includes(bare)) continue;
      if (f in allowed) used.add(f);
      else
        out.push(
          `${f}:${line}: imports ${target}: outside features/apps/ and app/, the applications mode is reached through apps/api, apps/open, apps/catalog, apps/guards (and apps/testing in a test)`,
        );
    }
  }
  for (const f of Object.keys(allowed))
    if (!used.has(f))
      out.push(
        `source-allowlist.mjs APPS_INNER: ${f} no longer imports an inner file of the applications mode: remove the exception`,
      );
  return out;
}
