// Source checks of the web app (run by `pnpm lint`, so by `pnpm check`), openspec refactor-architecture:
//   1. no HTML built as text: innerHTML, insertAdjacentHTML, dangerouslySetInnerHTML (React renders the views);
//   2. (file sizes: tools/check-size.mjs, for every package of the monorepo, also run by `lint`)
//   3. no colour literal in a stylesheet outside a custom property: theme colours are tokens
//      (design/tokens/tokens.css), a feature's own colours (felt, chips, suits) are named custom properties at the top
//      of its file;
//   4. no colour literal in a .ts/.tsx file (tests aside): a colour is a token or a feature's custom property, used from
//      CSS (a class, `var(--…)`); a canvas colour lives in fx/palette.ts; `hsl(${hue} …)` computed from a hue is fine;
//   5. a stylesheet is imported by app/styles.ts only, no component imports its own `.css`;
//   6. the library's controls, never hand-made: no <button>, <input>, <select>, <textarea>, tab role or library class
//      (`btn`…) outside design/;
//   7. no element built by hand: no document.createElement, createRoot( or new DOMParser outside named exceptions
//      (the app's root, canvas effects, flying pieces…); and lib/, design/ import nothing from features/ or app/.
//   8. a function returned by useEffectEvent is never called from a useLayoutEffect callback (eslint-plugin-react-hooks
//      does not enforce it): the effect event is for useEffect and listeners only.
//   9. the layers of design/ (tokens → primitives → composites → game: each imports only the layers above it), and
//      design/ reads neither the store nor the network (scripts/design-layers.mjs);
//  10. the component library's guardrails, found by scripts/library-rules.mjs, strict (scripts/library-check.mjs): no
//      root class of the library styled outside design/, no class styled only by another feature, layout values
//      through tokens, every export of design/index.ts in the ?kit page, in a test and used by the app, no confirm( /
//      alert( / prompt(, `as CSSProperties` only in design/, no block of declarations repeated in two stylesheets, no
//      zone that scrolls by itself outside the ScrollArea (scripts/raw-scrolls.mjs).
//  11. the drawing editor's boundaries (scripts/draw-boundaries.mjs): features/draw/editor/ imports only design/, lib/,
//      the packages, React, its allowed libraries and itself; fabric only in editor/fabric/, paper.js in editor/geometry/.
//  12. the document editor's boundary (scripts/richtext-boundaries.mjs): features/richtext/editor/ imports none of its
//      hosts (features/richtext/app/, features/proposals/).
// Exceptions: scripts/source-allowlist.mjs, each one named with its reason (the lists only shrink).
import fs from 'node:fs';
import path from 'node:path';
import { designLayerProblems } from './design-layers.mjs';
import { drawBoundaryProblems } from './draw-boundaries.mjs';
import { effectEventCalls } from './effect-events.mjs';
import { libraryProblems } from './library-check.mjs';
import { LIBRARY_CLASSES, measures } from './library-rules.mjs';
import { rawScrolls } from './raw-scrolls.mjs';
import { richtextBoundaryProblems } from './richtext-boundaries.mjs';
import * as allowlist from './source-allowlist.mjs';

const { COLOURS_TS, CONTROLS, CSS_IMPORTS, DOM_BUILD, HTML } = allowlist;

const SRC = path.resolve(import.meta.dirname, '../src');
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx|css)$/.test(e.name)) files.push(path.relative(SRC, p).split(path.sep).join('/'));
  }
})(SRC);

const errors = [];
const seen = { html: new Set() };
const HTML_SINK = /\b(innerHTML|insertAdjacentHTML|dangerouslySetInnerHTML)\b/g;
// a colour written out: #rgb…#rrggbbaa, rgb()/hsl()…, or a named colour as a value
const COLOR =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|(?<![\w-])(?:white|black|red|green|blue|yellow|orange|gray|grey|purple|pink|gold)(?![\w-])/i;

for (const f of files) {
  const text = fs.readFileSync(path.join(SRC, f), 'utf8');
  if (!f.endsWith('.css')) {
    const n = (text.match(HTML_SINK) ?? []).length;
    if (n) {
      seen.html.add(f);
      const allowed = HTML[f]?.[0] ?? 0;
      if (n > allowed)
        errors.push(
          `${f}: HTML built as text (${n} × innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML${allowed ? `, ${allowed} allowed` : ''}): render it with React`,
        );
    }
  }
  if (f.endsWith('.css') && f !== 'design/tokens/tokens.css') {
    const bare = text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')); // comments out, offsets kept
    for (const m of bare.matchAll(/(?<=^|[;{}\s])(-?[a-z][\w-]*)\s*:\s*([^;{}]+)/g)) {
      const value = m[2].replace(/\b(?:rgba?|hsla?)\([^()]*var\([^()]*\)[^()]*\)/g, ''); // computed from a variable: not a literal
      if (m[1].startsWith('--') || !COLOR.test(value)) continue;
      const line = bare.slice(0, m.index).split('\n').length;
      errors.push(
        `${f}:${line}: colour literal in « ${m[1]}: ${m[2].trim().replace(/\s+/g, ' ')} »: use a token (design/tokens/tokens.css) or a named custom property of the feature`,
      );
    }
  }
}
for (const f of Object.keys(HTML))
  if (!seen.html.has(f))
    errors.push(
      `scripts/source-allowlist.mjs: ${f} has no HTML built as text any more (or is gone): remove it from HTML`,
    );
for (const [f, [n]] of Object.entries(HTML)) {
  const now = seen.html.has(f) ? (fs.readFileSync(path.join(SRC, f), 'utf8').match(HTML_SINK) ?? []).length : 0;
  if (now && now < n)
    errors.push(`scripts/source-allowlist.mjs: ${f} has ${now} occurrence(s) left: lower its count to ${now}`);
}

// ---- colours in .ts/.tsx, and stylesheet imports (4 and 5): self-contained, run on their own
const TS_COLOUR = /(?<=['"`\s,:=(])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?)\(\s*[\d.]/gi;
const CSS_IMPORT = /^\s*import\s+(?:[^'"]*from\s+)?['"][^'"]+\.css['"]/gm;
function checkTsSources(problems) {
  const seenColours = new Set(),
    seenImports = new Set();
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
    const text = fs
      .readFileSync(path.join(SRC, f), 'utf8')
      .replace(/\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/[^\n]*/g, m => m.replace(/[^\n]/g, ' '));
    const found = [...text.matchAll(TS_COLOUR)];
    if (found.length) {
      seenColours.add(f);
      const allowed = COLOURS_TS[f]?.[0] ?? 0;
      if (found.length > allowed)
        problems.push(
          `${f}:${text.slice(0, found[0].index).split('\n').length}: colour literal « ${found[0][0]}… » in TypeScript (${found.length}${allowed ? `, ${allowed} allowed` : ''}): use a token or a named custom property from CSS (var(--…)), or fx/palette.ts for a canvas`,
        );
    }
    if (f !== 'app/styles.ts' && CSS_IMPORT.test(text)) {
      seenImports.add(f);
      if (!CSS_IMPORTS[f]) problems.push(`${f}: imports a stylesheet: list it in app/styles.ts instead`);
    }
    CSS_IMPORT.lastIndex = 0;
  }
  for (const [f, [n]] of Object.entries(COLOURS_TS)) {
    const now = !seenColours.has(f) ? 0 : [...fs.readFileSync(path.join(SRC, f), 'utf8').matchAll(TS_COLOUR)].length;
    if (!now)
      problems.push(
        `scripts/source-allowlist.mjs: ${f} has no colour literal any more (or is gone): remove it from COLOURS_TS`,
      );
    else if (Number.isFinite(n) && now < n)
      problems.push(`scripts/source-allowlist.mjs: ${f} has ${now} colour literal(s) left: lower its count to ${now}`);
  }
  for (const f of Object.keys(CSS_IMPORTS))
    if (!seenImports.has(f))
      problems.push(
        `scripts/source-allowlist.mjs: ${f} imports no stylesheet any more (or is gone): remove it from CSS_IMPORTS`,
      );
}
checkTsSources(errors);

// ---- Controls: the library's, never hand-made (openspec refactor-architecture, decision 13) ----
// Outside design/ (tests left out), a .tsx writes no <button>, <input>, <select> or <textarea> (a Button, IconButton,
// TextInput, Select, Checkbox, Range, FileInput, Pressable… of design/), no role="tab" / "tablist" (Tabs), and sets
// no class of a library piece by hand (`btn`, `icon-btn`, `tab`, `field`, `modal`…: the component that renders it).
// Exceptions: CONTROLS in source-allowlist.mjs ({ file: [count, why] }).
function checkControls(list) {
  const out = [];
  const RAW = /<(button|input|select|textarea)\b/g;
  const LIBRARY = new Set(LIBRARY_CLASSES.split(' '));
  const found = {};
  for (const f of list) {
    if (!f.endsWith('.tsx') || f.startsWith('design/') || /\.test\.tsx$/.test(f)) continue;
    const code = fs
      .readFileSync(path.join(SRC, f), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')) // comments out, lines kept
      .replace(/(^|\s)\/\/.*$/gm, '$1');
    const at = i => code.slice(0, i).split('\n').length;
    const hits = [];
    for (const m of code.matchAll(RAW)) hits.push(`${f}:${at(m.index)}: <${m[1]}> written by hand`);
    for (const m of code.matchAll(/\brole=["']tab(?:list)?["']/g))
      hits.push(`${f}:${at(m.index)}: tabs made by hand (Tabs)`);
    for (const m of code.matchAll(/\bclassName=(?:"([^"]*)"|'([^']*)'|\{)/g)) {
      let values = [m[1] ?? m[2]];
      if (values[0] === undefined) {
        // className={…}: every string written in the expression (cls('a', on && 'b'), `a ${x}`…)
        let i = m.index + m[0].length,
          depth = 1;
        const start = i;
        for (; depth && i < code.length; i++) depth += code[i] === '{' ? 1 : code[i] === '}' ? -1 : 0;
        const expr = code.slice(start, i - 1);
        values = [
          ...[...expr.matchAll(/'([^']*)'|"([^"]*)"/g)].map(q => q[1] ?? q[2]),
          ...[...expr.matchAll(/`([^`]*)`/g)].map(q => q[1].replace(/\$\{[^}]*\}/g, ' ')),
        ];
      }
      for (const w of values.join(' ').split(/\s+/))
        if (LIBRARY.has(w)) hits.push(`${f}:${at(m.index)}: class « ${w} » set by hand`);
    }
    if (!hits.length) continue;
    found[f] = hits.length;
    const allowed = CONTROLS[f]?.[0] ?? 0;
    if (hits.length > allowed)
      out.push(
        ...hits.map(
          h => `${h}${allowed ? ` (${hits.length} in the file, ${allowed} allowed)` : ''}: use the piece of design/`,
        ),
      );
  }
  for (const [f, [n]] of Object.entries(CONTROLS)) {
    if (!found[f])
      out.push(
        `scripts/source-allowlist.mjs: ${f} has no hand-made control any more (or is gone): remove it from CONTROLS`,
      );
    else if (found[f] < n)
      out.push(
        `scripts/source-allowlist.mjs: ${f} has ${found[f]} hand-made control(s) left: lower its count to ${found[f]}`,
      );
  }
  return out;
}
errors.push(...checkControls(files));

// ---- No element built by hand (7): React renders the views. Exceptions: DOM_BUILD in source-allowlist.mjs
// ({ 'file' or 'dir/': why }). And the direction of the imports: lib/ and design/ never import a feature or the shell.
function checkDomBuild(list) {
  const out = [],
    used = new Set();
  const BUILD = /\bdocument\.createElement(?:NS)?\(|\bcreateRoot\(|\bnew DOMParser\b/g;
  const UP = /^\s*(?:import|export)\b[^'"]*['"](\.\.\/)+(?:features|app)\//m;
  const allowed = f => Object.keys(DOM_BUILD).find(k => (k.endsWith('/') ? f.startsWith(k) : f === k));
  for (const f of list) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
    const code = fs
      .readFileSync(path.join(SRC, f), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
      .replace(/(^|\s)\/\/.*$/gm, '$1');
    const hits = [...code.matchAll(BUILD)];
    if (hits.length) {
      const k = allowed(f);
      if (k) used.add(k);
      else
        out.push(
          ...hits.map(
            m =>
              `${f}:${code.slice(0, m.index).split('\n').length}: « ${m[0]} » builds an element by hand: render it with React`,
          ),
        );
    }
    if (/^(lib|design)\//.test(f) && UP.test(code))
      out.push(`${f}: imports from features/ or app/ (lib/ and design/ come first: move what it needs down)`);
  }
  for (const k of Object.keys(DOM_BUILD))
    if (!used.has(k))
      out.push(
        `scripts/source-allowlist.mjs: ${k} builds no element by hand any more (or is gone): remove it from DOM_BUILD`,
      );
  return out;
}
errors.push(...checkDomBuild(files));

// ---- useEffectEvent from a layout effect (8)
for (const f of files)
  if (/\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    for (const p of effectEventCalls(fs.readFileSync(path.join(SRC, f), 'utf8'))) errors.push(`${f}:${p}`);

// ---- the layers of design/ (9)
errors.push(...designLayerProblems(SRC, files));

// ---- the drawing editor's boundaries (11)
errors.push(...drawBoundaryProblems(files, f => fs.readFileSync(path.join(SRC, f), 'utf8')));

// ---- the document editor's boundary (12)
errors.push(...richtextBoundaryProblems(files, f => fs.readFileSync(path.join(SRC, f), 'utf8')));

// ---- the library's guardrails (10): every finding is an error, unless it is a named exception
const library = measures(SRC, files);
const RAW_SCROLL = rawScrolls(files, f => fs.readFileSync(path.join(SRC, f), 'utf8'));
errors.push(...library.strict, ...libraryProblems({ ...library.lists, RAW_SCROLL }, allowlist));

if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(
  `✓ source checks: ${files.length} files (HTML as text, colours, stylesheet imports, controls, elements built by hand, effect events, design/'s layers, the drawing and document editors' boundaries, the library's guardrails)`,
);
