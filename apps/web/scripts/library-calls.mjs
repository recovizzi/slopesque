// The library's guardrails that read the calls and casts written in the sources (library-rules.mjs gathers them): each
// gives { file: { detail: its places } } as library-check.mjs reads it.
import { cssRules, lineOf, stripTs } from './source-scan.mjs';

const add = (found, key, at, detail = '') => ((found[key] ??= {})[detail] ??= []).push(at);

// ---- no confirm( / alert( / prompt( of the browser (a window of the library), and `as CSSProperties` only in design/
export function nativeDialogs(sources) {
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
// ---- a file dropped is read by useFileDrop (design/): no dataTransfer.files, no types.includes('Files') elsewhere
export function rawDrops(sources) {
  const found = {};
  for (const [f, raw] of sources) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f) || /^(design|app\/kit)\//.test(f)) continue;
    const code = stripTs(raw);
    for (const m of code.matchAll(/\bdataTransfer\.files\b|\.types\.includes\(\s*['"]Files['"]\s*\)/g))
      add(found, f, `${f}:${lineOf(code, m.index)}: « ${m[0]} » reads a dropped file by hand`);
  }
  return found;
}
export function styleCasts(sources) {
  const found = {};
  for (const [f, raw] of sources) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f) || f.startsWith('design/')) continue;
    const code = stripTs(raw);
    for (const m of code.matchAll(/\bas\s+(?:React\.)?CSSProperties\b/g))
      add(found, f, `${f}:${lineOf(code, m.index)}: « ${m[0]} »`);
  }
  return found;
}
// ---- a list without its marks is a Stack (`as="ul"`) or a List of design/: no `list-style: none` in a feature's sheet
// (the ?kit page's own sheets aside), the place of a list the library cannot draw named by an exception
export function rawLists(sheets) {
  const found = {};
  for (const [f, text] of sheets) {
    if (f.startsWith('design/') || f.startsWith('app/kit/')) continue;
    for (const r of cssRules(text))
      if (r.decls.some(([p, v]) => /^list-style(-type)?$/.test(p) && /^none\b/.test(v.trim())))
        add(found, f, `${f}:${r.line}: « ${r.sel} » takes the marks off a list by hand`, r.sel);
  }
  return found;
}
