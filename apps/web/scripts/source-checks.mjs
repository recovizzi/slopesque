// The self-contained checks of check-source.mjs (1, 3 to 7 and 8): each takes the files of src/ (paths relative to
// it), `read(file)` giving a file's text and, where it has exceptions, the list of source-allowlist.mjs; and gives
// its problems. Counted exceptions ({ file: [count, why] }) only go down: a file that has fewer than its count, or
// none, is a problem too.
import path from 'node:path';
import { effectEventCalls } from './effect-events.mjs';
import { classWords, lineOf, stripCss, stripTs, stripTsKeepUrls } from './source-scan.mjs';

const isTest = f => /\.test\.tsx?$/.test(f);
const stale = (list, f, what, count, now) =>
  !now
    ? `scripts/source-allowlist.mjs: ${f} has no ${what} any more (or is gone): remove it from ${list}`
    : count !== undefined && Number.isFinite(count) && now < count
      ? `scripts/source-allowlist.mjs: ${f} has ${now} ${what}(s) left: lower its count to ${now}`
      : null;

// ---- 1: no HTML built as text
const HTML_SINK = /\b(innerHTML|insertAdjacentHTML|dangerouslySetInnerHTML)\b/g;
export function htmlProblems(files, read, HTML) {
  const out = [],
    seen = new Map();
  for (const f of files) {
    if (f.endsWith('.css')) continue;
    const n = (read(f).match(HTML_SINK) ?? []).length;
    if (!n) continue;
    seen.set(f, n);
    const allowed = HTML[f]?.[0] ?? 0;
    if (n > allowed)
      out.push(
        `${f}: HTML built as text (${n} × innerHTML / insertAdjacentHTML / dangerouslySetInnerHTML${allowed ? `, ${allowed} allowed` : ''}): render it with React`,
      );
  }
  for (const [f, [count]] of Object.entries(HTML)) {
    const now = seen.get(f) ?? 0;
    if (!now)
      out.push(
        `scripts/source-allowlist.mjs: ${f} has no HTML built as text any more (or is gone): remove it from HTML`,
      );
    else if (now < count)
      out.push(`scripts/source-allowlist.mjs: ${f} has ${now} occurrence(s) left: lower its count to ${now}`);
  }
  return out;
}

// ---- 3: no colour literal in a stylesheet outside a custom property
// a colour written out: #rgb…#rrggbbaa, rgb()/hsl()…, or a named colour as a value
const COLOR =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|(?<![\w-])(?:white|black|red|green|blue|yellow|orange|gray|grey|purple|pink|gold)(?![\w-])/i;
export function cssColourProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!f.endsWith('.css') || f === 'design/tokens/tokens.css') continue;
    const bare = stripCss(read(f));
    for (const m of bare.matchAll(/(?<=^|[;{}\s])(-?[a-z][\w-]*)\s*:\s*([^;{}]+)/g)) {
      const value = m[2].replace(/\b(?:rgba?|hsla?)\([^()]*var\([^()]*\)[^()]*\)/g, ''); // computed from a variable: not a literal
      if (m[1].startsWith('--') || !COLOR.test(value)) continue;
      out.push(
        `${f}:${lineOf(bare, m.index)}: colour literal in « ${m[1]}: ${m[2].trim().replace(/\s+/g, ' ')} »: use a token (design/tokens/tokens.css) or a named custom property of the feature`,
      );
    }
  }
  return out;
}

// ---- 4 and 5: colours in .ts/.tsx, and stylesheet imports
const TS_COLOUR = /(?<=['"`\s,:=(])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?)\(\s*[\d.]/gi;
const CSS_IMPORT = /^\s*import\s+(?:[^'"]*from\s+)?['"][^'"]+\.css['"]/m;
/** The files that list the stylesheets: the app's, and the development pages' (left out of the extension's build). */
export const STYLE_LISTS = ['app/styles.ts', 'app/dev-styles.ts'];
export function tsSourceProblems(files, read, { COLOURS_TS, CSS_IMPORTS }) {
  const out = [],
    seenColours = new Set(),
    seenImports = new Set();
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || isTest(f)) continue;
    const text = stripTsKeepUrls(read(f));
    const found = [...text.matchAll(TS_COLOUR)];
    if (found.length) {
      seenColours.add(f);
      const allowed = COLOURS_TS[f]?.[0] ?? 0;
      if (found.length > allowed)
        out.push(
          `${f}:${lineOf(text, found[0].index)}: colour literal « ${found[0][0]}… » in TypeScript (${found.length}${allowed ? `, ${allowed} allowed` : ''}): use a token or a named custom property from CSS (var(--…)), or fx/palette.ts for a canvas`,
        );
    }
    if (!STYLE_LISTS.includes(f) && CSS_IMPORT.test(text)) {
      seenImports.add(f);
      if (!CSS_IMPORTS[f])
        out.push(
          `${f}: imports a stylesheet: list it in app/styles.ts (app/dev-styles.ts for a development page) instead`,
        );
    }
  }
  for (const [f, [n]] of Object.entries(COLOURS_TS)) {
    const now = seenColours.has(f) ? [...read(f).matchAll(TS_COLOUR)].length : 0;
    const why = stale('COLOURS_TS', f, 'colour literal', n, now);
    if (why) out.push(why);
  }
  for (const f of Object.keys(CSS_IMPORTS))
    if (!seenImports.has(f))
      out.push(
        `scripts/source-allowlist.mjs: ${f} imports no stylesheet any more (or is gone): remove it from CSS_IMPORTS`,
      );
  return out;
}

// ---- 6: the library's controls, never hand-made. Outside design/ (tests left out), a .tsx writes no <button>,
// <input>, <select> or <textarea>, no role="tab" / "tablist" (Tabs), and sets no class of a library piece by hand.
export function controlProblems(files, read, LIBRARY, CONTROLS) {
  const out = [],
    found = {};
  for (const f of files) {
    if (!f.endsWith('.tsx') || f.startsWith('design/') || isTest(f)) continue;
    const code = stripTs(read(f));
    const hits = [];
    for (const m of code.matchAll(/<(button|input|select|textarea)\b/g))
      hits.push(`${f}:${lineOf(code, m.index)}: <${m[1]}> written by hand`);
    for (const m of code.matchAll(/\brole=["']tab(?:list)?["']/g))
      hits.push(`${f}:${lineOf(code, m.index)}: tabs made by hand (Tabs)`);
    for (const { w, i } of classWords(code, { calls: false }))
      if (LIBRARY.has(w)) hits.push(`${f}:${lineOf(code, i)}: class « ${w} » set by hand`);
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
    const why = stale('CONTROLS', f, 'hand-made control', n, found[f]);
    if (why) out.push(why);
  }
  return out;
}

// ---- 7: no element built by hand (React renders the views), and the direction of the imports: lib/ and design/
// never import a feature or the shell. Exceptions: DOM_BUILD ({ 'file' or 'dir/': why }).
export function domBuildProblems(files, read, DOM_BUILD) {
  const out = [],
    used = new Set();
  const BUILD = /\bdocument\.createElement(?:NS)?\(|\bcreateRoot\(|\bnew DOMParser\b/g;
  const UP = /^\s*(?:import|export)\b[^'"]*['"](\.\.\/)+(?:features|app)\//m;
  const allowed = f => Object.keys(DOM_BUILD).find(k => (k.endsWith('/') ? f.startsWith(k) : f === k));
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || isTest(f)) continue;
    const code = stripTs(read(f));
    const hits = [...code.matchAll(BUILD)];
    if (hits.length) {
      const k = allowed(f);
      if (k) used.add(k);
      else
        out.push(
          ...hits.map(
            m => `${f}:${lineOf(code, m.index)}: « ${m[0]} » builds an element by hand: render it with React`,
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

// ---- every stylesheet is listed once: a .css file no list imports is never loaded, one listed twice is a mistake
export function styleListProblems(files, read) {
  const listed = new Map();
  for (const list of STYLE_LISTS.filter(l => files.includes(l)))
    for (const m of stripTs(read(list)).matchAll(/^\s*import\s+['"]([^'"]+\.css)['"]/gm)) {
      const css = path.posix.normalize(path.posix.join(path.posix.dirname(list), m[1]));
      listed.set(css, [...(listed.get(css) ?? []), list]);
    }
  const out = [];
  for (const f of files)
    if (f.endsWith('.css') && !listed.has(f)) out.push(`${f}: no stylesheet list imports it: add it to app/styles.ts`);
  for (const [css, lists] of listed)
    if (lists.length > 1) out.push(`${css}: listed ${lists.length} times (${lists.join(', ')}): once is enough`);
  return out;
}

// ---- the library's barrel: outside design/, a file imports `design` (design/index.ts), never a file inside it (a stylesheet
// apart, listed by app/styles.ts). The
// ?kit page, which shows the pieces' internals (the icon registry, the hooks), is the one reader of the inside.
const DEEP = /^\s*(?:import|export)\b[^'"]*['"](?:\.\.?\/)+(?:[\w-]+\/)*design\/(?![^'"]*\.css['"])[^'"]+['"]/gm;
export function deepDesignImportProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || f.startsWith('design/') || f.startsWith('app/kit/')) continue;
    const code = stripTs(read(f));
    for (const m of code.matchAll(DEEP))
      out.push(
        `${f}:${lineOf(code, m.index)}: imports inside design/: import the piece from design/index.ts (…/design)`,
      );
  }
  return out;
}

// ---- 8: useEffectEvent from a layout effect
export function effectEventProblems(files, read) {
  return files
    .filter(f => /\.tsx?$/.test(f) && !isTest(f))
    .flatMap(f => effectEventCalls(read(f)).map(p => `${f}:${p}`));
}

// ---- 14: « reduce motion » read in one place (lib/motion.ts)
const REDUCED_MOTION = /\bmatchMedia\(\s*[^)]*prefers-reduced-motion/g;
export function reducedMotionProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || isTest(f) || f === 'lib/motion.ts') continue;
    const code = stripTsKeepUrls(read(f));
    for (const m of code.matchAll(REDUCED_MOTION))
      out.push(
        `${f}:${lineOf(code, m.index)}: reads prefers-reduced-motion itself: use reducedMotion() (lib/motion.ts), or useMedia in a piece`,
      );
  }
  return out;
}
