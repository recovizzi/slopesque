// Source checks of the web app (run by `pnpm lint`, so by `pnpm check`), openspec refactor-architecture:
//   1. no HTML built as text: innerHTML, insertAdjacentHTML, dangerouslySetInnerHTML (React renders the views);
//   2. files of a sensible size: at most 300 lines, unless a `size-exception: <why>` comment opens the file;
//   3. no colour literal in a stylesheet outside a custom property: theme colours are tokens (design/tokens.css),
//      a feature's own colours (felt, chips, suits) are named custom properties at the top of its file.
// Provisional exceptions: scripts/source-allowlist.mjs (each with its owner; the list only shrinks).
import fs from 'node:fs';
import path from 'node:path';
import { HTML, SIZE } from './source-allowlist.mjs';
import { CONTROLS } from './source-allowlist.mjs';

const SRC = path.resolve(import.meta.dirname, '../src');
const MAX_LINES = 300;
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx|css)$/.test(e.name)) files.push(path.relative(SRC, p).split(path.sep).join('/'));
  }
})(SRC);

const errors = [];
const seen = { html: new Set(), size: new Set() };
const HTML_SINK = /\b(innerHTML|insertAdjacentHTML|dangerouslySetInnerHTML)\b/g;
// a colour written out: #rgb…#rrggbbaa, rgb()/hsl()…, or a named colour as a value
const COLOR =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|(?<![\w-])(?:white|black|red|green|blue|yellow|orange|gray|grey|purple|pink|gold)(?![\w-])/i;

for (const f of files) {
  const text = fs.readFileSync(path.join(SRC, f), 'utf8');
  const lines = text.split('\n');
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
  const count = lines.at(-1) === '' ? lines.length - 1 : lines.length;
  if (count > MAX_LINES && !lines.slice(0, 5).some(l => l.includes('size-exception:'))) {
    seen.size.add(f);
    if (!SIZE[f])
      errors.push(
        `${f}: ${count} lines (max ${MAX_LINES}): split it by responsibility, or justify it in a \`size-exception:\` comment at its top`,
      );
  }
  if (f.endsWith('.css') && f !== 'design/tokens.css') {
    const bare = text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')); // comments out, offsets kept
    for (const m of bare.matchAll(/(?<=^|[;{}\s])(-?[a-z][\w-]*)\s*:\s*([^;{}]+)/g)) {
      const value = m[2].replace(/\b(?:rgba?|hsla?)\([^()]*var\([^()]*\)[^()]*\)/g, ''); // computed from a variable: not a literal
      if (m[1].startsWith('--') || !COLOR.test(value)) continue;
      const line = bare.slice(0, m.index).split('\n').length;
      errors.push(
        `${f}:${line}: colour literal in « ${m[1]}: ${m[2].trim().replace(/\s+/g, ' ')} »: use a token (design/tokens.css) or a named custom property of the feature`,
      );
    }
  }
}
for (const f of Object.keys(HTML))
  if (!seen.html.has(f))
    errors.push(
      `scripts/source-allowlist.mjs: ${f} has no HTML built as text any more (or is gone): remove it from HTML`,
    );
for (const f of Object.keys(SIZE))
  if (!seen.size.has(f))
    errors.push(
      `scripts/source-allowlist.mjs: ${f} is no longer over ${MAX_LINES} lines (or is gone): remove it from SIZE`,
    );
for (const [f, [n]] of Object.entries(HTML)) {
  const now = seen.html.has(f) ? (fs.readFileSync(path.join(SRC, f), 'utf8').match(HTML_SINK) ?? []).length : 0;
  if (now && now < n)
    errors.push(`scripts/source-allowlist.mjs: ${f} has ${now} occurrence(s) left: lower its count to ${now}`);
}

// ---- Controls: the library's, never hand-made (openspec refactor-architecture, decision 13) ----
// Outside design/ (tests left out), a .tsx writes no <button>, <input>, <select> or <textarea> (a Button, IconButton,
// TextInput, Select, Checkbox, Range, FileInput, Pressable… of design/), no role="tab" / "tablist" (Tabs), and sets
// no class of a library piece by hand (`btn`, `icon-btn`, `tab`, `field`, `modal`…: the component that renders it).
// Exceptions: CONTROLS in source-allowlist.mjs ({ file: [count, why] }).
function checkControls(list) {
  const out = [];
  const RAW = /<(button|input|select|textarea)\b/g;
  // the root classes of design/'s pieces (their modifiers — on, sm, ghost… — are free words)
  const LIBRARY = new Set(
    (
      'btn icon-btn tabs tab-list tab tab-label seg-group seg choice check field chip dot tag room-card avatar modal ' +
      'modal-backdrop modal-buttons drawer drawer-body timer timer-fill timer-text note alert ok-note danger-note'
    ).split(' '),
  );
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

if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ source checks: ${files.length} files (HTML as text, size, colours)`);
