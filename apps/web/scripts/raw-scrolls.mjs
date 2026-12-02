// A guardrail of the component library (check 10 of check-source.mjs, openspec update-scroll-area): a zone that
// scrolls is a ScrollArea (design/composites/ScrollArea.tsx, its thin bar that grows and is grabbed), never a raw
// `overflow: auto | scroll | overlay` — in a stylesheet (outside the ScrollArea's own) or in a style written in a .tsx.
// Measured as { file: { selector (or the style written): its places } }; library-check.mjs judges them (RAW_SCROLL).
import { cssRules } from './library-rules.mjs';

const OWN = 'design/composites/scroll-area.css';
const PROP = /^overflow(-[xy]|-block|-inline)?$/;
const VALUE = /\b(auto|scroll|overlay)\b/;
const INLINE = /\boverflow(?:X|Y|Block|Inline)?\s*:\s*['"`][^'"`]*\b(?:auto|scroll|overlay)\b[^'"`]*['"`]/g;

/** The raw scrolls of the files of src/ (`read` gives a file's text). */
export function rawScrolls(files, read) {
  const found = {};
  const add = (f, detail, at) => ((found[f] ??= {})[detail] ??= []).push(at);
  for (const f of files) {
    if (f === OWN || /\.test\.tsx?$/.test(f)) continue;
    const text = read(f);
    if (f.endsWith('.css')) {
      for (const r of cssRules(text))
        for (const [p, v] of r.decls)
          if (PROP.test(p) && VALUE.test(v))
            for (const s of r.selectors) add(f, s, `${f}:${r.line}: « ${s} { ${p}: ${v} } » scrolls by itself`);
    } else if (/\.tsx?$/.test(f)) {
      const code = text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
      for (const m of code.matchAll(INLINE))
        add(f, m[0], `${f}:${code.slice(0, m.index).split('\n').length}: « ${m[0]} » scrolls by itself`);
    }
  }
  return found;
}
