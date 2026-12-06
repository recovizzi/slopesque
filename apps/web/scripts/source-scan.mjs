// What every guardrail script reads the source with: the file list of src/, comments blanked out (offsets and lines
// kept, so a finding names the right line), the lines of a position, the rules of a stylesheet, the class words of a
// component.
import fs from 'node:fs';
import path from 'node:path';

/** Every .ts, .tsx and .css file under `src`, as paths relative to it, with `/` separators. */
export function listSources(src) {
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx|css)$/.test(e.name)) files.push(path.relative(src, p).split(path.sep).join('/'));
    }
  })(src);
  return files;
}

const blank = m => m.replace(/[^\n]/g, ' ');
/** A stylesheet without its comments. */
export const stripCss = text => text.replace(/\/\*[\s\S]*?\*\//g, blank);
/** A .ts/.tsx without its comments (a `//` after whitespace or at a line start). */
export const stripTs = code => stripCss(code).replace(/(^|\s)\/\/.*$/gm, '$1');
/** A .ts/.tsx without its comments, a `//` after a colon or a quote left alone (a URL in a string, a colour pattern). */
export const stripTsKeepUrls = code => code.replace(/\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/[^\n]*/g, blank);
/** The line (from 1) of the offset `i` of `text`. */
export const lineOf = (text, i) => text.slice(0, i).split('\n').length;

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

/** Every class word written in a (comment-free) .tsx: in className="…" and className={…} (the strings and templates of
 *  the expression), and, unless `calls` is false, in cls(…); each with the offset of its attribute or call. */
export function classWords(code, { calls = true } = {}) {
  const out = [];
  const found = /\bclassName=(?:"([^"]*)"|'([^']*)'|\{)|\bcls\(/g;
  for (const m of code.matchAll(found)) {
    if (m[0] === 'cls(' && !calls) continue;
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
