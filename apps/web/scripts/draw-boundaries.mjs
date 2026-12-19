// Check 11 of check-source.mjs: the drawing editor's boundaries (openspec add-draw-app, design.md § 4). The editor
// (features/draw/editor/) is a reusable component: it imports only the library (design/), lib/, the bundled fonts
// (fonts/), the workspace's packages (@slopesque/*), React, its allowed libraries and its own files — never the shell
// (app/), another feature or the app that hosts it (features/draw/app/): everything else comes through its props. Fabric is imported only by
// its adapter (features/draw/editor/fabric/), paper.js only by the editor's geometry (features/draw/editor/geometry/),
// so that a major version of either touches one folder. Tests may also import their tools (vitest, Testing Library).
// Its hosts import the editor's entry (features/draw/editor) only; inside it, the adapter is read by its component and
// its entry only: the rest, the host's contract included, goes through the DrawEngine and the EngineKit. (A host's stylesheets, listed by app/styles.ts,
// and the tests, which mock what the editor loads, are left out.) The app's own folders with an entry (export/,
// storage/) are imported through it only — its `index.ts`, by name — save the housekeeping, a chunk of its own the
// apps' registry loads; the same exceptions. The bundled fonts (fonts/: the editor, the rich text and the book write
// with them) are imported through their entry (fonts/index.ts) only, and import neither a feature nor the shell.
import path from 'node:path';
import { lineOf, stripTs } from './source-scan.mjs';

const EDITOR = 'features/draw/editor/';
/** The libraries the editor may import (a package name, or its subpaths). */
const LIBRARIES = [
  'react',
  'react-dom',
  'zustand',
  'fabric',
  'paper',
  'paper-core',
  'perfect-freehand',
  'dompurify',
  'gifenc',
];
const TEST_TOOLS = ['vitest', '@testing-library/react', '@testing-library/user-event'];
/** A library kept to one folder: its importers must be under it. */
const CONFINED = [
  { names: ['fabric'], folder: `${EDITOR}fabric/` },
  { names: ['paper', 'paper-core'], folder: `${EDITOR}geometry/` },
];

/** The files of the editor that may import its fabric adapter: the component and its entry, with the tests and their
 *  fakes (test/); the rest goes through the DrawEngine. */
const ADAPTER_READERS = ['DrawEditor.tsx', 'index.ts'].map(n => `${EDITOR}${n}`);
const ADAPTER = `${EDITOR}fabric`;
/** The bundled fonts' folder (their names, families and files, their loader), and its entry. */
const FONTS = 'fonts';
const FONTS_ENTRY = [FONTS, `${FONTS}/index`];
const within = (target, dir) => target === dir || target.startsWith(`${dir}/`);

/** The app's folders imported through their entry (`index.ts`) only, from outside them. */
const ENTRIES = ['features/draw/app/export', 'features/draw/app/storage'];
/** Files of those folders loaded as chunks of their own (a dynamic import by the apps' registry). */
const OWN_CHUNKS = ['features/draw/app/storage/housekeep'];
/** `target` is inside an entry's folder, not its entry, nor a chunk of its own, imported by `f` from outside. */
const pastEntry = (f, target) =>
  ENTRIES.find(
    e =>
      within(target, e) &&
      target !== e &&
      target !== `${e}/index` &&
      !within(f, e) &&
      !OWN_CHUNKS.includes(target) &&
      !target.endsWith('.css'),
  );

const IMPORT =
  /^\s*(?:import|export)(?:\s+type\b)?(?:[^'";]*?\bfrom)?\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm;

/** The imports of a source file `f` (relative to src/): each one's specifier, its line, and for a relative one its
 *  target (relative to src/, normalised); comments left out. */
export function importsOf(f, text) {
  const code = stripTs(text);
  return [...code.matchAll(IMPORT)].map(m => {
    const spec = m[1] ?? m[2];
    const line = lineOf(code, m.index);
    const target = spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(f), spec)) : null;
    return { spec, line, target };
  });
}
/** A bare import's package: `fabric/extensions` → fabric, `@slopesque/draw` → @slopesque/draw. */
const packageOf = spec =>
  spec
    .split('/')
    .slice(0, spec.startsWith('@') ? 2 : 1)
    .join('/');

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function drawBoundaryProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f)) continue;
    const test = /\.test\.tsx?$/.test(f);
    for (const { spec, line, target } of importsOf(f, read(f))) {
      const where = `${f}:${line}`;
      const pkg = spec.startsWith('.') ? null : packageOf(spec);
      const inFonts = within(f, FONTS);
      if (target && !test && !inFonts && within(target, FONTS) && !FONTS_ENTRY.includes(target))
        out.push(`${where}: imports ${target} inside the bundled fonts: import their entry (${FONTS}) only`);
      if (target && inFonts && /^(features|app)(\/|$)/.test(target))
        out.push(`${where}: the bundled fonts import ${target}: they import neither a feature nor the shell`);
      for (const c of CONFINED)
        if (pkg && c.names.includes(pkg) && !f.startsWith(c.folder))
          out.push(`${where}: imports ${spec} outside ${c.folder} (the one folder that may: the editor's adapter)`);
      const entry = target && !test && !f.startsWith(EDITOR) ? pastEntry(f, target) : undefined;
      if (entry) out.push(`${where}: imports ${target}: from outside ${entry}/, import its entry (${entry}) only`);
      if (!f.startsWith(EDITOR)) {
        if (target?.startsWith(EDITOR) && !test && !target.endsWith('.css'))
          out.push(
            `${where}: imports ${target} inside the drawing editor: a host imports the editor's entry only (${EDITOR.slice(0, -1)})`,
          );
        continue;
      }
      if (
        target &&
        within(target, ADAPTER) &&
        !test &&
        !within(f, ADAPTER) &&
        !f.startsWith(`${EDITOR}test/`) &&
        !ADAPTER_READERS.includes(f)
      )
        out.push(
          `${where}: imports ${target}, the fabric adapter: only ${ADAPTER_READERS.map(r => r.slice(EDITOR.length)).join(', ')} may; the rest of the editor goes through the DrawEngine`,
        );
      if (pkg) {
        const fine = pkg.startsWith('@slopesque/') || LIBRARIES.includes(pkg) || (test && TEST_TOOLS.includes(pkg));
        if (!fine) out.push(`${where}: the drawing editor imports ${spec}: not one of its allowed libraries`);
        continue;
      }
      const inside = [EDITOR.slice(0, -1), 'design', 'lib', FONTS].some(d => within(target, d));
      if (!inside)
        out.push(
          `${where}: the drawing editor imports ${target}: it imports only design/, lib/, fonts/ and itself (its host gives it the rest through its props)`,
        );
    }
  }
  return out;
}
