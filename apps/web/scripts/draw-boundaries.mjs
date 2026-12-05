// Check 11 of check-source.mjs: the drawing editor's boundaries (openspec add-draw-app, design.md § 4). The editor
// (features/draw/editor/) is a reusable component: it imports only the library (design/), lib/, the workspace's
// packages (@slopesque/*), React, its allowed libraries and its own files — never the shell (app/), another feature
// or the app that hosts it (features/draw/app/): everything else comes through its props. Fabric is imported only by
// its adapter (features/draw/editor/fabric/), paper.js only by the editor's geometry (features/draw/editor/geometry/),
// so that a major version of either touches one folder. Tests may also import their tools (vitest, Testing Library).
import path from 'node:path';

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

const IMPORT =
  /^\s*(?:import|export)(?:\s+type\b)?(?:[^'";]*?\bfrom)?\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm;
const strip = code => code.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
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
    const code = strip(read(f));
    const test = /\.test\.tsx?$/.test(f);
    for (const m of code.matchAll(IMPORT)) {
      const spec = m[1] ?? m[2];
      const where = `${f}:${code.slice(0, m.index).split('\n').length}`;
      const pkg = spec.startsWith('.') ? null : packageOf(spec);
      for (const c of CONFINED)
        if (pkg && c.names.includes(pkg) && !f.startsWith(c.folder))
          out.push(`${where}: imports ${spec} outside ${c.folder} (the one folder that may: the editor's adapter)`);
      if (!f.startsWith(EDITOR)) continue;
      if (pkg) {
        const fine = pkg.startsWith('@slopesque/') || LIBRARIES.includes(pkg) || (test && TEST_TOOLS.includes(pkg));
        if (!fine) out.push(`${where}: the drawing editor imports ${spec}: not one of its allowed libraries`);
        continue;
      }
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
      const inside = [EDITOR.slice(0, -1), 'design', 'lib'].some(d => target === d || target.startsWith(`${d}/`));
      if (!inside)
        out.push(
          `${where}: the drawing editor imports ${target}: it imports only design/, lib/ and itself (its host gives it the rest through its props)`,
        );
    }
  }
  return out;
}
