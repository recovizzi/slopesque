// Check 12 of check-source.mjs: the document editor's boundary (openspec add-proposals-app, design decision 1) and the
// Texte riche's public entries.
//  - The editor (features/richtext/editor/) is a component its hosts mount with their profile: it never imports a host
//    — the Texte riche app (features/richtext/app/), the Propositions app (features/proposals/), Ma Petite Histoire
//    (features/book/) —, everything a host
//    decides comes through its props (profile, draft store, action, banner). Lighter than the drawing editor's: it
//    uses the shared pickers; what it may import outside features/richtext/ is listed here (EDITOR_MAY), nothing else.
//    It does not read the shell (app/): the room — members, emoji, stickers, the connection, the upload, the toast — is
//    given by its host as the `room` prop (editor/room.ts); only the type of an upload's usage comes from app/upload.
//  - A feature outside features/richtext/ imports it by its two entries — features/richtext (light: the model, the
//    reader, the card, the picture of a document) and features/richtext/editor (heavy: Tiptap, only for the hosts that
//    mount the editor) — never by a file inside; the one exception is the lazy `import()` of the app's own entry
//    (features/richtext/app/RichTextApp), which is what makes its chunk. A test may reach inside.
import { importsOf } from './draw-boundaries.mjs';

const RICHTEXT = 'features/richtext';
const EDITOR = `${RICHTEXT}/editor/`;
/** The hosts the editor never imports. */
const HOSTS = [`${RICHTEXT}/app`, 'features/proposals', 'features/book'];
/** What the editor imports outside features/richtext/ (a folder, or a file without its extension), besides design/ and
 *  lib/: the shared pickers, the apps' open API, the requests of Dessin and Stickers (« Modifier dans Dessin »,
 *  « Ajouter aux stickers »). */
const EDITOR_MAY = ['features/pickers', 'features/apps/open', 'features/draw/app/request', 'features/stickers/open'];
/** The shell (app/) is not read by the editor: its host gives it the room (editor/room.ts, the `room` prop) — but for
 *  the type of an upload's usage. */
const SHELL_MAY = ['app/upload'];
const ENTRIES = [RICHTEXT, `${RICHTEXT}/index`, `${RICHTEXT}/editor`, `${RICHTEXT}/editor/index`];
const LAZY_APP = `${RICHTEXT}/app/RichTextApp`;

const within = (target, root) => target === root || target.startsWith(`${root}/`);
const isTest = f => /\.test\.tsx?$/.test(f);

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function richtextBoundaryProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f)) continue;
    const inEditor = f.startsWith(EDITOR),
      inside = f.startsWith(`${RICHTEXT}/`);
    if (!inEditor && (inside || isTest(f))) continue;
    for (const { spec, line, target } of importsOf(f, read(f))) {
      if (!target || target.endsWith('.css')) continue;
      if (inEditor) {
        const host = HOSTS.find(h => within(target, h));
        if (host)
          out.push(
            `${f}:${line}: the document editor imports ${target}: it never imports a host (${host}/), whose choices come through its props`,
          );
        else if (target.startsWith('app/') && !isTest(f) && !SHELL_MAY.some(m => within(target, m)))
          out.push(
            `${f}:${line}: the document editor imports ${target}: it reads the shell through its \`room\` prop (editor/room.ts), which its host builds`,
          );
        else if (
          target.startsWith('features/') &&
          !within(target, RICHTEXT) &&
          !EDITOR_MAY.some(m => within(target, m))
        )
          out.push(
            `${f}:${line}: the document editor imports ${target}, outside what it may (EDITOR_MAY in scripts/richtext-boundaries.mjs: the shared pickers, the apps' open API, Dessin's and Stickers' requests)`,
          );
      } else if (within(target, RICHTEXT) && !ENTRIES.includes(target) && target !== LAZY_APP)
        out.push(
          `${f}:${line}: imports ${spec} inside the Texte riche: import features/richtext (the model, the reader, the card) or features/richtext/editor (the editor), their two entries`,
        );
    }
  }
  return out;
}
