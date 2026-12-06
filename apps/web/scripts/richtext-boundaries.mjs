// Check 12 of check-source.mjs: the document editor's boundary (openspec add-proposals-app, design decision 1). The
// editor (features/richtext/editor/) is a component its hosts mount with their profile: it never imports a host — the
// Texte riche app (features/richtext/app/), the Propositions app (features/proposals/) —, everything a host decides
// comes through its props (profile, draft store, action, banner). Lighter than the drawing editor's: it still reads the
// room (editor/room.ts), the chat's pickers and the panel's store.
import { importsOf } from './draw-boundaries.mjs';

const EDITOR = 'features/richtext/editor/';
/** The hosts the editor never imports. */
const HOSTS = ['features/richtext/app', 'features/proposals'];

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function richtextBoundaryProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!f.startsWith(EDITOR) || !/\.tsx?$/.test(f)) continue;
    for (const { line, target } of importsOf(f, read(f))) {
      const host = target && HOSTS.find(h => target === h || target.startsWith(`${h}/`));
      if (host)
        out.push(
          `${f}:${line}: the document editor imports ${target}: it never imports a host (${host}/), whose choices come through its props`,
        );
    }
  }
  return out;
}
