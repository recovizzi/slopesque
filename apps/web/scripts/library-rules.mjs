// The library's guardrails of check-source.mjs (openspec refactor-architecture, decision 18), each
// one measured here as { key (a file, or an export of design/): { detail (a selector, a class, a declaration; '' for
// none): its places } }; library-check.mjs fails on each one that is not a named exception of source-allowlist.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { nativeDialogs, rawDrops, rawLists, styleCasts } from './library-calls.mjs';
import { classWords, cssRules, lineOf, stripTs } from './source-scan.mjs';
/** The classes of a piece's content, set by its user (`<p className="modal-text">` in a Modal): restyled never, set freely. */
const USER_SET = new Set(['modal-text', 'modal-list', 'danger-text']);

/** The root classes of design/'s pieces, read from their stylesheets (tokens/ holds the utilities, `.row`…, free to use): the class a selector starts with (`.btn.sm`,
 *  `.modal .field` → btn, modal; `input.mono` is led by an element, not a root). The modifiers (on, sm, ghost…) come
 *  after it, free words. A class a component sets but no sheet of design/ styles has nothing to override. */
export function libraryClasses(sheets) {
  const roots = new Set();
  for (const [f, text] of sheets)
    if (f.startsWith('design/') && !f.startsWith('design/tokens/'))
      for (const r of cssRules(text))
        for (const s of r.selectors) {
          const first = /^\.([\w-]+)/.exec(s);
          if (first) roots.add(first[1]);
        }
  return roots;
}

const add = (found, key, at, detail = '') => ((found[key] ??= {})[detail] ??= []).push(at);

// ---- no restyling of a library root class outside design/ (its props, or its documented custom properties), nor of the
// controls it draws by an element selector (`.x input`), nor an `!important`
const CONTROL_ELEMENT = /(?:^|[\s>+~])(?:input|select|textarea|button)(?:\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?)*$/;
function restyles(sheets, roots) {
  const found = {};
  for (const [f, text] of sheets) {
    if (f.startsWith('design/')) continue;
    for (const r of cssRules(text))
      for (const s of r.selectors) {
        const root = [...s.matchAll(/\.([\w-]+)/g)].map(m => m[1]).find(c => roots.has(c));
        if (root) add(found, f, `${f}:${r.line}: « ${s} » styles the library's .${root}`, s);
        else if (CONTROL_ELEMENT.test(s))
          add(found, f, `${f}:${r.line}: « ${s} » styles a control the library draws (an element selector)`, s);
      }
    for (const r of cssRules(text))
      for (const [prop, value] of r.decls)
        if (/!important/.test(value))
          add(
            found,
            f,
            `${f}:${r.line}: « ${prop}: ${value} » forces a value over a piece's or a rule's own`,
            `${r.sel} { ${prop}: ${value} }`,
          );
  }
  return found;
}

// ---- no class of another feature: a class set in features/<x>/ is styled by features/<x>/ or design/. The card
// games are the exception: features/cards/ holds the common table and one folder per game, each its own area, and a
// game may use the common table's classes too (the folders are read, no game is named here).
const SPLIT = 'cards';
const STATE = /^is-/; // a state modifier (`is-over`): scoped by the class it is compounded with, shared by name

function areaOf(files) {
  const games = new Set(files.map(f => new RegExp(`^features/${SPLIT}/([^/]+)/`).exec(f)?.[1]).filter(Boolean));
  return f => {
    if (!f.startsWith('features/')) return f.split('/')[0];
    const [, a, b] = f.split('/');
    return a === SPLIT && games.has(b) ? `${a}/${b}` : a;
  };
}
function crossFeature(sheets, sources, files) {
  const area = areaOf(files);
  const owners = new Map(); // class → { area → first sheet:line }
  for (const [f, text] of sheets) {
    if (f.startsWith('app/kit/')) continue; // the ?kit page's own classes: a dev page, not an owner
    for (const r of cssRules(text))
      for (const m of r.sel.matchAll(/\.([\w-]+)/g)) {
        const o = owners.get(m[1]) ?? new Map();
        if (!o.has(area(f))) o.set(area(f), `${f}:${r.line}`);
        owners.set(m[1], o);
      }
  }
  const found = {};
  for (const [f, code] of sources) {
    if (!f.startsWith('features/') || !f.endsWith('.tsx')) continue;
    const mine = area(f),
      seen = new Set();
    const allowed = new Set([mine, 'design', mine.split('/')[0]]);
    for (const { w, i } of classWords(code)) {
      const o = owners.get(w);
      if (STATE.test(w) || seen.has(w) || !o || [...o.keys()].some(a => allowed.has(a))) continue;
      seen.add(w);
      add(found, f, `${f}:${lineOf(code, i)}: class « ${w} » is styled by another feature (${[...o.values()][0]})`, w);
    }
  }
  // the other way: a feature's stylesheet styles a class only another part of the app sets (a feature's, the shell's)
  const feature = f => f.split('/').slice(0, 2).join('/'),
    setters = new Map(); // class → { feature (or app, lib…) → first source:line }
  for (const [f, code] of sources) {
    if (f.startsWith('app/kit/') || /\.test\.tsx?$/.test(f)) continue;
    for (const { w, i } of classWords(code)) {
      const o = setters.get(w) ?? new Map(),
        a = f.startsWith('features/') ? feature(f) : f.split('/')[0];
      if (!o.has(a)) o.set(a, `${f}:${lineOf(code, i)}`);
      setters.set(w, o);
    }
  }
  for (const [f, text] of sheets) {
    if (!f.startsWith('features/')) continue;
    const mine = feature(f);
    for (const r of cssRules(text))
      for (const c of new Set([...r.sel.matchAll(/\.([\w-]+)/g)].map(m => m[1]))) {
        const o = setters.get(c);
        if (STATE.test(c) || !o || o.has(mine) || o.has('design')) continue;
        add(found, f, `${f}:${r.line}: « ${r.sel} » styles .${c}, a class set by ${[...o.values()][0]}`, c);
      }
  }
  return found;
}

// ---- layout values through tokens: gap, padding, margin, border-radius, font-size (and a font's size), z-index and
// box-shadow written by hand (0, 1px, %, em aside). A value that has an exact token is always an error (strict).
const SPACE = { 2: 1, 4: 2, 6: 3, 8: 4, 10: 5, 12: 6, 14: 7, 16: 8, 18: 9, 22: 11, 24: 12, 28: 14, 32: 16 };
const RADIUS = { 4: 'xs', 6: 'sm', 8: 'md', 10: 'lg', 12: '', 14: 'xl', 16: '2xl', 99: 'pill' };
const TEXT = { 10: '2xs', 11: 'xs', 12: 'sm', 13: 'md', 14: 'base', 15: 'lg', 17: 'xl', 22: '2xl' };
const Z = {
  5: 'raised',
  30: 'table',
  32: 'fx',
  40: 'overlay',
  50: 'tip',
  60: 'pop',
  65: 'drag',
  70: 'modal-backdrop',
  71: 'modal',
};
const LENGTH = /(?<![\w.#-])(-?)(\d*\.?\d+)(px|rem)\b/g;
function layoutValue(file, prop, value) {
  const kind = /^(gap|row-gap|column-gap|padding|margin)(-[a-z-]+)?$/.test(prop)
    ? 'space'
    : /^border(-[a-z]+)*-radius$/.test(prop)
      ? 'radius'
      : prop === 'font-size' || prop === 'font'
        ? 'text'
        : prop === 'z-index' || prop === 'box-shadow'
          ? prop
          : null;
  if (!kind || (kind === 'z-index' && file.startsWith('fx/'))) return null; // the effects' own scale, in their layer
  if (kind === 'z-index') {
    const n = value.trim();
    if (!/^-?\d+$/.test(n) || n === '0') return null;
    return { exact: Z[n] && `var(--z-${Z[n]})` };
  }
  let lengths = [...value.matchAll(LENGTH)].filter(m => !(m[3] === 'px' && ['0', '1'].includes(m[2])));
  if (prop === 'font') lengths = lengths.filter(m => value[m.index - 1] !== '/').slice(0, 1); // the size, not the line
  if (!lengths.length) return null;
  const token = m => {
    if (m[1] || m[3] !== 'px') return undefined;
    if (kind === 'space' && SPACE[m[2]]) return `var(--space-${SPACE[m[2]]})`;
    if (kind === 'radius' && RADIUS[m[2]] !== undefined) return `var(--radius${RADIUS[m[2]] && `-${RADIUS[m[2]]}`})`;
    if (kind === 'text' && TEXT[m[2]]) return `var(--text-${TEXT[m[2]]})`;
  };
  const exact = lengths.map(m => token(m) && `${m[0]} → ${token(m)}`).filter(Boolean);
  return { exact: exact.join(', ') };
}
function layoutValues(sheets) {
  const found = {},
    strict = [];
  for (const [f, text] of sheets) {
    if (f === 'design/tokens/tokens.css') continue;
    for (const r of cssRules(text))
      for (const [prop, value] of r.decls) {
        const v = layoutValue(f, prop, value);
        if (!v) continue;
        const where = `${f}:${r.line}: « ${prop}: ${value} »`;
        if (v.exact) strict.push(`${where} has an exact token: ${v.exact}`);
        else add(found, f, `${where} written by hand`, `${prop}: ${value}`);
      }
  }
  return { found, strict };
}

// ---- every export of design/index.ts in the ?kit page, in a test of design/, and imported by the app (outside design/
// and the ?kit page): no piece of the library left unused
const exportsOf = code =>
  [...code.matchAll(/export\s*\{([^}]*)\}\s*from/g)]
    .flatMap(m => m[1].split(','))
    .map(s => s.trim())
    .filter(s => s && !s.startsWith('type '));
function unused(sources) {
  const used = new Set();
  for (const [f, raw] of sources) {
    if (/^(design|app\/kit)\//.test(f) || /\.test\.tsx?$/.test(f)) continue;
    for (const m of stripTs(raw).matchAll(
      /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"](?:\.\.?\/)+(?:[\w-]+\/)*design['"]/g,
    ))
      for (const n of m[1].split(','))
        used.add(
          n
            .trim()
            .replace(/^type\s+/, '')
            .split(/\s+as\s+/)[0],
        );
  }
  // a piece the app does not import itself, but another piece that is used renders (`<Counter` in IconButton.tsx)
  // is used: it is how the app draws it
  const index = stripTs(sources.get('design/index.ts') ?? '');
  const fileOf = new Map();
  for (const m of index.matchAll(/export\s*\{([^}]*)\}\s*from\s*'\.\/([^']+)'/g))
    for (const n of exportsOf(m[0])) fileOf.set(n, `design/${m[2]}`);
  const code = new Map();
  const rendered = (n, by) => {
    const file = [`${fileOf.get(by)}.tsx`, `${fileOf.get(by)}.ts`].find(f => sources.has(f));
    if (!file) return false;
    if (!code.has(file)) code.set(file, stripTs(sources.get(file)));
    return new RegExp(`<${n}\\b`).test(code.get(file));
  };
  for (let grew = true; grew;) {
    grew = false;
    for (const n of fileOf.keys())
      if (!used.has(n) && [...used].some(by => by !== n && fileOf.has(by) && rendered(n, by))) {
        used.add(n);
        grew = true;
      }
  }
  const found = {};
  for (const n of exportsOf(index))
    if (!used.has(n))
      add(found, n, `design/index.ts: ${n} is imported by no file of the app (outside design/ and ?kit)`);
  return found;
}
function untried(sources) {
  const code = f => stripTs(sources.get(f) ?? '');
  const names = exportsOf(code('design/index.ts'));
  const text = test =>
    [...sources.keys()]
      .filter(f => (test ? /^design\/.*\.test\.tsx?$/.test(f) : /^app\/kit\/.*\.tsx$/.test(f)))
      .map(code)
      .join('\n');
  const [kit, tests] = [text(false), text(true)];
  const has = (t, n) => new RegExp(`(?<![\\w$])${n}(?![\\w$])`).test(t);
  const kitless = {},
    testless = {};
  for (const n of names) {
    if (!has(kit, n)) add(kitless, n, `design/index.ts: ${n} is shown nowhere in the ?kit page`);
    if (!has(tests, n)) add(testless, n, `design/index.ts: ${n} is used by no test of design/`);
  }
  return { kitless, testless };
}

// ---- duplicated declaration blocks: the same 4 declarations or more (a whole block) in two stylesheets or more
function duplicates(sheets) {
  const blocks = new Map(); // the declarations, sorted → the rules that hold exactly them
  for (const [f, text] of sheets)
    for (const r of cssRules(text)) {
      if (r.decls.length < 4) continue;
      const key = r.decls
        .map(([p, v]) => `${p}:${v}`)
        .sort()
        .join(';');
      blocks.set(key, [...(blocks.get(key) ?? []), { f, r }]);
    }
  const found = {};
  for (const same of blocks.values()) {
    if (new Set(same.map(x => x.f)).size < 2) continue;
    for (const { f, r } of same) {
      const other = same.find(x => x.f !== f);
      add(found, f, `${f}:${r.line}: « ${r.sel} » repeats the block of ${other.f}:${other.r.line}`, r.sel);
    }
  }
  return found;
}

/** Every measure, from the files of src/ (paths relative to it). */
export function measures(src, files) {
  const read = f => fs.readFileSync(path.join(src, f), 'utf8');
  const sheets = new Map(files.filter(f => f.endsWith('.css')).map(f => [f, read(f)]));
  const sources = new Map(files.filter(f => /\.tsx?$/.test(f)).map(f => [f, read(f)]));
  const roots = libraryClasses(sheets),
    layout = layoutValues(sheets),
    tried = untried(sources);
  return {
    roots,
    controls: new Set([...roots].filter(c => !USER_SET.has(c))),
    strict: layout.strict,
    lists: {
      RESTYLE: restyles(sheets, roots),
      CROSS_FEATURE: crossFeature(sheets, sources, files),
      LAYOUT_VALUES: layout.found,
      NO_KIT: tried.kitless,
      NO_TEST: tried.testless,
      UNUSED: unused(sources),
      NATIVE_DIALOGS: nativeDialogs(sources),
      STYLE_CASTS: styleCasts(sources),
      RAW_DROP: rawDrops(sources),
      RAW_LIST: rawLists(sheets),
      DUPLICATE_BLOCKS: duplicates(sheets),
    },
  };
}
