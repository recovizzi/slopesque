// Check 19 of check-source.mjs: every class a stylesheet of src/ selects is written somewhere in the app's sources
// (tests aside), so a class renamed in the code but not in its stylesheet fails instead of silently unstyling the
// element. A class counts as written when it is a word of a string literal (a `className`, a `cls(…)` argument,
// `classList.add('x')`, a `closest('.x')`…) or of a template's literal text; a template that builds a class from a
// prefix (`is-${kind}`, `disk-col-${style}`) writes every class with that prefix (a prefix ends with « - »). A class
// the code never writes — one a library puts in the DOM, or one built from a prefix without a dash — is a named
// exception (ORPHAN_CLASSES in source-allowlist.mjs). Measured as { stylesheet: { class: its places } };
// library-check.mjs judges them.
import { cssRules } from './source-scan.mjs';

/** The string literals of a .ts/.tsx, comments skipped: each quoted string, each literal chunk of a template, and the
 *  `prefixes` a template's chunk ends with right before a `${` (`is-${x}` → `is-`). A quote is closed on its line
 *  (an apostrophe of a JSX text does not swallow the file). */
export function literals(code) {
  const strings = [],
    prefixes = [],
    open = []; // the brace depth at which each open `${` of a template closes
  let depth = 0;
  const chunk = from => {
    let j = from,
      s = '';
    while (j < code.length && code[j] !== '`' && !(code[j] === '$' && code[j + 1] === '{')) {
      if (code[j] === '\\') j++;
      s += code[j++] ?? '';
    }
    strings.push(s);
    if (code[j] !== '$') return j + 1;
    const prefix = /(?:^|[^\w-])([a-z][\w-]*-)$/i.exec(s);
    if (prefix) prefixes.push(prefix[1]);
    open.push(++depth);
    return j + 2;
  };
  for (let i = 0; i < code.length;) {
    const c = code[i],
      next = code[i + 1];
    if (c === '/' && next === '/') {
      const end = code.indexOf('\n', i);
      i = end < 0 ? code.length : end;
    } else if (c === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      i = end < 0 ? code.length : end + 2;
    } else if (c === "'" || c === '"') {
      let j = i + 1,
        s = '';
      while (j < code.length && code[j] !== c && code[j] !== '\n') {
        if (code[j] === '\\') j++;
        s += code[j++] ?? '';
      }
      if (code[j] === c) strings.push(s);
      i = j + 1;
    } else if (c === '`') i = chunk(i + 1);
    else if (c === '}' && open.at(-1) === depth) {
      open.pop();
      depth--;
      i = chunk(i + 1);
    } else {
      if (c === '{') depth++;
      else if (c === '}') depth--;
      i++;
    }
  }
  return { strings, prefixes };
}

/** The classes a selector selects: `.x` outside its attribute selectors and quoted values (`[href$='.png']`). */
export const selectedClasses = sel =>
  [...sel.replace(/\[[^\]]*\]|'[^']*'|"[^"]*"/g, ' ').matchAll(/\.(-?[a-z_][\w-]*)/gi)].map(m => m[1]);

/** The classes the stylesheets of `files` select that no source writes (`read` gives a file's text). */
export function orphanClasses(files, read) {
  const words = new Set(),
    prefixes = new Set();
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
    const found = literals(read(f));
    for (const p of found.prefixes) prefixes.add(p);
    for (const s of found.strings) for (const w of s.split(/[^\w-]+/)) if (w) words.add(w);
  }
  const written = c => words.has(c) || [...prefixes].some(p => c.startsWith(p));
  const found = {};
  for (const f of files) {
    if (!f.endsWith('.css')) continue;
    for (const r of cssRules(read(f)))
      for (const s of r.selectors)
        for (const c of new Set(selectedClasses(s)))
          if (!written(c)) ((found[f] ??= {})[c] ??= []).push(`${f}:${r.line}: « ${s} » selects .${c}`);
  }
  return found;
}
