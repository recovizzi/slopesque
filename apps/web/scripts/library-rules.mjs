// The library's guardrails of check-source.mjs (openspec refactor-architecture, decision 18, tasks 9.3 and 9.18), each
// one measured here as { key (a file, or an export of design/): { detail (a selector, a class, a declaration; '' for
// none): its places } }; library-check.mjs fails on each one that is not a named exception of source-allowlist.mjs.
import fs from 'node:fs';
import path from 'node:path';
// the root classes of design/'s pieces (their modifiers — on, sm, ghost… — are free words), set by their component
export const LIBRARY_CLASSES = [
  'btn icon-btn tabs tab-list tab tab-label seg-group seg choice choice-media choice-text check field chip dot tag', // controls and windows (9.3)
  'room-card avatar modal modal-backdrop modal-buttons drawer drawer-body timer timer-fill timer-text timer-bar note',
  'input-group input-addon alert ok-note danger-note timestamp divider divider-label scroll-area scroll-area-view scroll-track scroll-thumb',
  // primitives and composites of waves 1 to 3 (9.5 → 9.9), RichInput (add-stickers-app), then by their change
  'counter crown meter meter-fill meter-step stack thumb thumb-img thumb-remove panel panel-head panel-icon toolbar glass',
  'panel-title panel-aside list list-row list-row-media list-row-body list-row-text list-row-aside menu popover pop rich-input',
  'drop-zone drop-hint empty-state loading-state toast toaster toast-text tip countdown elapsed lightbox lightbox-scrim rich-input-pic',
  'menu-keys reader reader-sheet reader-head reader-head-text reader-body reader-view reader-foot equalizer volume-gauge volume-gauge-value volume-gauge-track volume-gauge-level', // add-richtext-app, add-sound-player
  'felt tilt tilt-in tilt-glare marquee marquee-track marquee-row rich-select rich-select-face rich-select-pop rich-select-scroll rich-select-list rich-select-option rich-select-check', // add-decks-app
  'switch switch-track switch-thumb switch-label glide glide-cap glide-band glass-tone breadcrumb breadcrumb-trail breadcrumb-link breadcrumb-current breadcrumb-levels breadcrumb-dot breadcrumb-sep color-picker color-picker-plane color-picker-slider color-picker-hue color-picker-alpha color-picker-knob color-picker-foot color-picker-preview color-picker-hex menu-section menu-section-title unit-input unit-input-unit unit-input-aside crown-rating crown-rating-cell crown-rating-base crown-rating-faded crown-rating-fill crown-rating-line crown-rating-others crown-rating-bubble', // add-draw-app, add-draw-motion, add-proposals-app
  // the pieces of the game layer (9.10, 9.11)
  'stage-head stage-head-title stage-head-sub stage-head-text stage-head-timer stage-head-tools stage-actions',
  'player-name player-name-bot player-row player-row-rank presence results-panel results-panel-title',
  'results-panel-list score-row score-row-rank score-row-who score-row-detail score-row-extra score-row-points',
  'announce-box rules-head results-panel-outcome results-panel-details results-panel-summary result-steps result-step',
].join(' ');
// the classes of a piece's content, set by its user (`<p className="modal-text">` in a Modal): never restyled either
const LIBRARY_PARTS = 'modal-text modal-list';
const ROOTS = new Set([...LIBRARY_CLASSES.split(' '), ...LIBRARY_PARTS.split(' ')]);

const stripCss = text => text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')); // lines kept
const stripTs = code =>
  code.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
const lineOf = (text, i) => text.slice(0, i).split('\n').length;

/** The innermost rules of a stylesheet: their selectors, declarations ([property, value]) and line. */
export function cssRules(text) {
  const bare = stripCss(text),
    out = [];
  for (const m of bare.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (!sel || sel.startsWith('@')) continue;
    const decls = [...m[2].matchAll(/(?:^|;)\s*(-?[a-z][\w-]*)\s*:\s*([^;]+)/g)].map(d => [
      d[1],
      d[2].trim().replace(/\s+/g, ' '),
    ]);
    out.push({
      sel: sel.replace(/\s+/g, ' '),
      selectors: sel.split(',').map(s => s.trim()),
      decls,
      line: lineOf(bare, m.index + m[1].indexOf(sel)),
    });
  }
  return out;
}

/** Every class word written in a .tsx: in className="…" / {…} (strings and templates of the expression) and cls(…). */
function classWords(code) {
  const out = [];
  for (const m of code.matchAll(/\bclassName=(?:"([^"]*)"|'([^']*)'|\{)|\bcls\(/g)) {
    let values = [m[1] ?? m[2]];
    if (values[0] === undefined) {
      let i = m.index + m[0].length,
        depth = 1;
      const start = i,
        [open, close] = m[0].endsWith('(') ? ['(', ')'] : ['{', '}'];
      for (; depth && i < code.length; i++) depth += code[i] === open ? 1 : code[i] === close ? -1 : 0;
      const expr = code.slice(start, i - 1);
      values = [
        ...[...expr.matchAll(/'([^']*)'|"([^"]*)"/g)].map(q => q[1] ?? q[2]),
        ...[...expr.matchAll(/`([^`]*)`/g)].map(q => q[1].replace(/\$\{[^}]*\}/g, ' ')),
      ];
    }
    for (const w of values.join(' ').split(/\s+/)) if (/^[a-z][\w-]*$/i.test(w)) out.push({ w, i: m.index });
  }
  return out;
}

const add = (found, key, at, detail = '') => ((found[key] ??= {})[detail] ??= []).push(at);

// ---- no restyling of a library root class outside design/ (its props, or its documented custom properties)
function restyles(sheets) {
  const found = {};
  for (const [f, text] of sheets) {
    if (f.startsWith('design/')) continue;
    for (const r of cssRules(text))
      for (const s of r.selectors) {
        const root = [...s.matchAll(/\.([\w-]+)/g)].map(m => m[1]).find(c => ROOTS.has(c));
        if (root) add(found, f, `${f}:${r.line}: « ${s} » styles the library's .${root}`, s);
      }
  }
  return found;
}

// ---- no class of another feature: a class set in features/<x>/ is styled by features/<x>/, design/ or app/ (a card
// game by the common table, features/cards/, too)
const area = f =>
  f.startsWith('features/')
    ? (/^features\/(cards\/(?:tarot|tdc|holdem|coinche)|[^/]+)\//.exec(f)?.[1] ?? f)
    : f.split('/')[0];
function crossFeature(sheets, sources) {
  const owners = new Map(); // class → { area → first sheet:line }
  for (const [f, text] of sheets)
    for (const r of cssRules(text))
      for (const m of r.sel.matchAll(/\.([\w-]+)/g)) {
        const o = owners.get(m[1]) ?? new Map();
        if (!o.has(area(f))) o.set(area(f), `${f}:${r.line}`);
        owners.set(m[1], o);
      }
  const found = {};
  for (const [f, code] of sources) {
    if (!f.startsWith('features/') || !f.endsWith('.tsx')) continue;
    const mine = area(f),
      seen = new Set();
    const allowed = new Set([mine, 'design', 'app', ...(mine.startsWith('cards/') ? ['cards'] : [])]);
    for (const { w, i } of classWords(code)) {
      const o = owners.get(w);
      if (seen.has(w) || !o || [...o.keys()].some(a => allowed.has(a))) continue;
      seen.add(w);
      add(found, f, `${f}:${lineOf(code, i)}: class « ${w} » is styled by another feature (${[...o.values()][0]})`, w);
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
  const found = {};
  for (const n of exportsOf(stripTs(sources.get('design/index.ts') ?? '')))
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

// ---- no confirm( / alert( / prompt( of the browser (a window of the library), and `as CSSProperties` only in design/
function nativeDialogs(sources) {
  const found = {};
  for (const [f, raw] of sources) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
    const code = stripTs(raw);
    for (const m of code.matchAll(/(?<![\w$.])(?:window\.)?(confirm|alert|prompt)\s*\(/g)) {
      if (new RegExp(`(?:\\bfunction\\s+|\\b(?:const|let|var)\\s+|,\\s*)${m[1]}\\s*(?:=[^=]|\\()`).test(code)) continue;
      add(found, f, `${f}:${lineOf(code, m.index)}: « ${m[0]} » opens the browser's own window`);
    }
  }
  return found;
}
function styleCasts(sources) {
  const found = {};
  for (const [f, raw] of sources) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f) || f.startsWith('design/')) continue;
    const code = stripTs(raw);
    for (const m of code.matchAll(/\bas\s+(?:React\.)?CSSProperties\b/g))
      add(found, f, `${f}:${lineOf(code, m.index)}: « ${m[0]} »`);
  }
  return found;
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
  const layout = layoutValues(sheets),
    tried = untried(sources);
  return {
    strict: layout.strict,
    lists: {
      RESTYLE: restyles(sheets),
      CROSS_FEATURE: crossFeature(sheets, sources),
      LAYOUT_VALUES: layout.found,
      NO_KIT: tried.kitless,
      NO_TEST: tried.testless,
      UNUSED: unused(sources),
      NATIVE_DIALOGS: nativeDialogs(sources),
      STYLE_CASTS: styleCasts(sources),
      DUPLICATE_BLOCKS: duplicates(sheets),
    },
  };
}
