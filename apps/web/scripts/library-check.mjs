// Check 10 of check-source.mjs, strict (openspec refactor-architecture): every finding of the library's
// guardrails (library-rules.mjs) fails, unless it is a named exception of source-allowlist.mjs with its reason; an
// exception that matches nothing any more fails too (remove it).

/** Each list: how to fix one of its findings (the error), and how its exceptions are keyed in source-allowlist.mjs. */
const LISTS = {
  RESTYLE: [
    'styles a root class of the library outside design/: adapt the component by its props (variant, tone, size…) or by the custom properties its stylesheet documents, set on your own class',
    '{ stylesheet: { selector: why } }',
  ],
  CROSS_FEATURE: [
    "a feature depends on another feature's stylesheet, or styles a class another part of the app sets: style the class in its own folder, set a class of your own (or a custom property the piece reads), or move the shared piece into design/",
    '{ component or stylesheet: { class: why } }',
  ],
  LAYOUT_VALUES: [
    'a layout value written by hand: use a token (design/tokens/tokens.css), or a named custom property at the top of the stylesheet for a geometry of its own',
    "{ stylesheet: { 'property: value': why } }",
  ],
  NO_KIT: ['an export of design/index.ts missing from the ?kit page: add its demonstration', '{ export: why }'],
  NO_TEST: ['an export of design/index.ts that no test of design/ uses: test it', '{ export: why }'],
  UNUSED: [
    'an export of design/index.ts that no feature uses: use it, or stop exporting it (a piece used only inside design/)',
    '{ export: why }',
  ],
  NATIVE_DIALOGS: [
    "the browser's own window: ask with a window of the library (ConfirmDialog, Modal)",
    '{ file: why }',
  ],
  STYLE_CASTS: [
    '`as CSSProperties` outside design/: write the custom properties with cssVars() (design/cls.ts)',
    '{ file: why }',
  ],
  RAW_DROP: ['a dropped file read by hand: take it with useFileDrop (design/), or DropZone', '{ file: why }'],
  RAW_LIST: [
    'a list whose marks are taken off by hand (`list-style: none`): draw it with a Stack (`as="ul"`, its gap, `dir`, `wrap`) or a List of design/, its place in your own class',
    '{ stylesheet: { selector: why } }',
  ],
  RAW_SCROLL: [
    'a zone that scrolls by itself (overflow: auto | scroll): make it a ScrollArea of design/ (className: its place, viewClassName: its layout)',
    "{ file: { selector or 'style written': why } }",
  ],
  ORPHAN_CLASSES: [
    'a stylesheet selects a class no source of the app writes (a class renamed in the code, or a dead rule): select the class the code writes, or delete the rule',
    '{ stylesheet: { class: why } }',
  ],
  DUPLICATE_BLOCKS: [
    'a block of declarations repeated in another stylesheet: share it (a piece of design/, or one class)',
    '{ stylesheet: { selector: why } }',
  ],
};

const isWhy = why => typeof why === 'string' && why.trim().length > 0;

/** The problems of `lists` ({ list: { key: { detail: places } } }) against the exceptions ({ list: { key: why or
 *  { detail: why } } }). */
export function libraryProblems(lists, exceptions) {
  const out = [];
  for (const [list, found] of Object.entries(lists)) {
    const allowed = exceptions[list] ?? {};
    for (const [key, details] of Object.entries(found))
      for (const [detail, at] of Object.entries(details)) {
        const why = detail ? allowed[key]?.[detail] : allowed[key];
        if (!isWhy(why))
          out.push(
            ...at.map(a => `${a}: ${LISTS[list][0]} (or a named exception, ${list} in scripts/source-allowlist.mjs)`),
          );
      }
    for (const [key, entry] of Object.entries(allowed)) {
      const pairs = typeof entry === 'string' ? [['', entry]] : Object.entries(entry);
      for (const [detail, why] of pairs) {
        const where = `scripts/source-allowlist.mjs: ${list} ${key}${detail ? ` « ${detail} »` : ''}`;
        if (!found[key]?.[detail]) out.push(`${where} matches nothing any more: remove it`);
        else if (!isWhy(why)) out.push(`${where} has no reason: say why, in one line (${LISTS[list][1]})`);
      }
    }
  }
  return out;
}
