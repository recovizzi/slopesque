import { describe, expect, it } from 'vitest';
import { libraryClasses, measures } from './library-rules.mjs';
import { cssRules } from './source-scan.mjs';
import { withSrc } from './test-src.mjs';

const measure = files => withSrc(files, (src, list) => measures(src, list));
const INDEX = "export { Alpha, useBeta } from './composites/Alpha';\nexport type { T } from './x';";
const DESIGN = {
  'design/index.ts': INDEX,
  'app/kit/Kit.tsx': 'const k = [Alpha, useBeta];',
  'design/composites/Alpha.test.tsx': 'Alpha; useBeta;',
};

describe('cssRules', () => {
  it('lists the innermost rules with selectors, declarations and line, comments left out', () => {
    const rules = cssRules(
      '/* a { x: y } */\n.a,\n.b > .c { color: red; margin: 0 4px }\n@media (x) {\n  .d { top: 0 }\n}',
    );
    expect(rules.map(r => r.selectors)).toEqual([['.a', '.b > .c'], ['.d']]);
    expect(rules[0].decls).toEqual([
      ['color', 'red'],
      ['margin', '0 4px'],
    ]);
    expect(rules[0].line).toBe(2);
    expect(rules[1].line).toBe(5);
  });
});

describe("the library's guardrails measured", () => {
  it('derives the root classes from the sheets of design/, not from the utilities or the modifiers', () => {
    const roots = libraryClasses(
      new Map([
        [
          'design/composites/modal.css',
          '.modal { top: 0 }\n.modal-body.form { gap: 0 }\n.modal .field { top: 0 }\ninput.mono { top: 0 }',
        ],
        ['design/primitives/button.css', '.btn.sm, .icon-btn:hover { top: 0 }\n@media (x) { .tag { top: 0 } }'],
        ['design/tokens/base.css', '.row { display: flex }'],
        ['features/x/x.css', '.mine { top: 0 }'],
      ]),
    );
    expect([...roots].sort()).toEqual(['btn', 'icon-btn', 'modal', 'modal-body', 'tag']);
  });
  it('measures the roots, and the ones a user may set by hand apart', () => {
    const m = measure({ ...DESIGN, 'design/composites/modal.css': '.modal-text { margin: 0 }\n.modal { top: 0 }' });
    expect([...m.roots].sort()).toEqual(['modal', 'modal-text']);
    expect([...m.controls]).toEqual(['modal']);
  });
  it('finds a root class restyled outside design/', () => {
    const m = measure({
      ...DESIGN,
      'features/x/x.css': '.modal-body { overflow: hidden }\n.x .btn.sm { gap: 0 }\n.mine { top: 0 }',
      'design/composites/alpha.css': '.btn { top: 0 }\n.modal-body { padding: 0 }',
    });
    expect(Object.keys(m.lists.RESTYLE)).toEqual(['features/x/x.css']);
    expect(Object.keys(m.lists.RESTYLE['features/x/x.css'])).toEqual(['.modal-body', '.x .btn.sm']);
  });
  it('counts the shell as a stylesheet of its own, and leaves the ?kit page and state classes out', () => {
    const m = measure({
      ...DESIGN,
      'app/shell.css': '.shell-thing { top: 0 }',
      'app/kit/kit.css': '.kit-only { top: 0 }',
      'features/a/a.css': '.a-box.is-over { top: 0 }',
      'features/b/B.tsx': 'const x = <i className="shell-thing kit-only is-over" />;',
    });
    expect(Object.keys(m.lists.CROSS_FEATURE)).toEqual(['features/b/B.tsx']);
    expect(Object.keys(m.lists.CROSS_FEATURE['features/b/B.tsx'])).toEqual(['shell-thing']);
  });
  it('finds a control styled by an element selector, and an !important', () => {
    const m = measure({
      ...DESIGN,
      'features/x/x.css':
        ".x input { top: 0 }\n.x select:hover { top: 0 }\nbutton.mine { top: 0 }\n.x input[type='range'] { top: 0 }\n.y { color: red !important }",
    });
    expect(Object.keys(m.lists.RESTYLE['features/x/x.css'])).toEqual([
      '.x input',
      '.x select:hover',
      ".x input[type='range']",
      '.y { color: red !important }',
    ]);
  });
  it('finds a dropped file read by hand outside design/ and the kit', () => {
    const m = measure({
      ...DESIGN,
      'features/x/X.tsx': "const f = e.dataTransfer.files; if (!e.dataTransfer.types.includes('Files')) return;",
      'design/composites/D.tsx': 'const f = e.dataTransfer.files;',
      'app/kit/K.tsx': 'const f = e.dataTransfer.files;',
    });
    expect(Object.keys(m.lists.RAW_DROP)).toEqual(['features/x/X.tsx']);
    expect(m.lists.RAW_DROP['features/x/X.tsx']['']).toHaveLength(2);
  });
  it('finds a list whose marks are taken off by hand, outside design/ and the kit', () => {
    const m = measure({
      ...DESIGN,
      'features/x/x.css':
        '.a { list-style: none; margin: 0 }\n.b, .c { list-style-type: none }\n.d { list-style: disc }',
      'design/composites/list.css': '.list { list-style: none }',
      'app/kit/kit.css': '.k { list-style: none }',
    });
    expect(Object.keys(m.lists.RAW_LIST)).toEqual(['features/x/x.css']);
    expect(Object.keys(m.lists.RAW_LIST['features/x/x.css'])).toEqual(['.a', '.b, .c']);
  });
  it('finds a class styled only by another feature', () => {
    const m = measure({
      ...DESIGN,
      'features/a/a.css': '.a-thing { top: 0 }',
      'features/b/B.tsx': 'const x = <i className="a-thing b-own" />;',
      'features/a/A.tsx': 'const x = <i className="a-thing" />;',
    });
    expect(Object.keys(m.lists.CROSS_FEATURE)).toEqual(['features/b/B.tsx']);
    expect(m.lists.CROSS_FEATURE['features/b/B.tsx']['a-thing'][0]).toMatch(/B\.tsx:1: class « a-thing » is styled by/);
  });
  it("finds a feature's stylesheet that styles a class another part of the app sets", () => {
    const m = measure({
      ...DESIGN,
      'features/a/A.tsx': 'const x = <i className={cls("a-face", on && "is-on")} />;',
      'features/a/a.css': '.a-face { top: 0 }',
      'app/Shell.tsx': 'const x = <i className="bar" />;',
      'features/b/b.css': '.b-mini.a-face { width: 1px }\n.bar .b-mini { top: 0 }\n.b-mini.is-on { top: 1px }',
      'features/b/B.tsx': 'const x = <i className="b-mini" />;',
    });
    expect(m.lists.CROSS_FEATURE['features/b/b.css']).toEqual({
      'a-face': ['features/b/b.css:1: « .b-mini.a-face » styles .a-face, a class set by features/a/A.tsx:1'],
      bar: ['features/b/b.css:2: « .bar .b-mini » styles .bar, a class set by app/Shell.tsx:1'],
    });
    expect(Object.keys(m.lists.CROSS_FEATURE)).toEqual(['features/b/b.css']);
  });
  it("finds a feature's sheet that re-styles a class another feature sets and styles", () => {
    const m = measure({
      ...DESIGN,
      'features/a/A.tsx': 'const x = <i className="a-face" />;',
      'features/a/a.css': '.a-face { top: 0 }',
      'features/b/B.tsx': 'const x = <i className="b-own" />;',
      'features/b/b.css': '.a-face { top: 1px }\n.b-own .a-face { left: 0 }',
    });
    expect(Object.keys(m.lists.CROSS_FEATURE)).toEqual(['features/b/b.css']);
    expect(m.lists.CROSS_FEATURE['features/b/b.css']['a-face']).toHaveLength(2);
    expect(m.lists.CROSS_FEATURE['features/b/b.css']['a-face'][0]).toMatch(
      /b\.css:1: « \.a-face » styles \.a-face, a class set by features\/a\/A\.tsx:1/,
    );
  });
  it('reads the card games from the folders of features/cards/', () => {
    const m = measure({
      ...DESIGN,
      'features/cards/belote/belote.css': '.bel-trick { top: 0 }',
      'features/cards/tarot/tarot.css': '.tar-bid { top: 0 }',
      'features/cards/tarot/T.tsx': 'const x = <i className="tar-bid bel-trick" />;',
    });
    expect(Object.keys(m.lists.CROSS_FEATURE['features/cards/tarot/T.tsx'])).toEqual(['bel-trick']);
  });
  it('lets a card game use the common table sheet', () => {
    const m = measure({
      ...DESIGN,
      'features/cards/table.css': '.seat { top: 0 }',
      'features/cards/tarot/T.tsx': 'const x = <i className="seat" />;',
      'features/cards/holdem/H.tsx': 'const x = <i className="seat" />;',
    });
    expect(m.lists.CROSS_FEATURE).toEqual({});
  });
  it('is strict on a layout value that has a token, and lists the others', () => {
    const m = measure({
      ...DESIGN,
      'features/x/x.css':
        '.a { padding: 8px 5px; border-radius: 12px; z-index: 40; font-size: 13px; margin: 0 1px }\n.b { padding: 5px }',
    });
    expect(m.strict).toHaveLength(4);
    expect(m.strict.join('\n')).toMatch(/8px → var\(--space-4\)/);
    expect(m.strict.join('\n')).toMatch(/z-index: 40.*var\(--z-overlay\)/);
    expect(m.lists.LAYOUT_VALUES).toEqual({ 'features/x/x.css': { 'padding: 5px': [expect.any(String)] } });
  });
  it('skips the tokens sheet and the effects z-index', () => {
    const m = measure({
      ...DESIGN,
      'design/tokens/tokens.css': ':root { padding: 8px }',
      'fx/fx.css': '.f { z-index: 40 }',
    });
    expect(m.strict).toEqual([]);
  });
  it('finds exports missing from the kit, from the tests and from the app', () => {
    const m = measure({
      'design/index.ts': INDEX,
      'app/kit/Kit.tsx': 'const k = [Alpha];',
      'design/composites/Alpha.test.tsx': 'useBeta;',
      'features/x/X.tsx': "import { useBeta, type T } from '../../design';",
    });
    expect(Object.keys(m.lists.NO_KIT)).toEqual(['useBeta']);
    expect(Object.keys(m.lists.NO_TEST)).toEqual(['Alpha']);
    expect(Object.keys(m.lists.UNUSED)).toEqual(['Alpha']);
  });
  it('counts a piece another used piece renders as used, and says which one nobody draws', () => {
    const m = measure({
      'design/index.ts':
        "export { Outer } from './composites/Outer';\nexport { Inner } from './primitives/Inner';\nexport { Lone } from './primitives/Lone';\nexport { Pair, PairItem } from './composites/Pair';",
      'design/composites/Outer.tsx': 'const O = () => <Inner />;',
      'design/primitives/Inner.tsx': 'const I = () => <i />;',
      'design/composites/Pair.tsx': 'const P = () => <PairItem />;\nconst Q = () => <Lone />;',
      'features/x/X.tsx': "import { Outer, Pair } from '../../design';",
    });
    expect(Object.keys(m.lists.UNUSED)).toEqual([]);
    const lone = measure({
      'design/index.ts': "export { Outer } from './composites/Outer';\nexport { Lone } from './primitives/Lone';",
      'design/composites/Outer.tsx': 'const O = () => <Inner />;',
      'features/x/X.tsx': "import { Outer } from '../../design';",
    });
    expect(Object.keys(lone.lists.UNUSED)).toEqual(['Lone']);
  });
  it('finds the browser dialogs and `as CSSProperties` outside design/', () => {
    const m = measure({
      ...DESIGN,
      'features/x/X.tsx':
        "const a = confirm('x');\nconst b = window.alert('y');\nconst s = { a: 1 } as CSSProperties;\nfunction prompt() {}\nprompt();",
      'design/composites/Cast.tsx': 'const s = { a: 1 } as CSSProperties;',
    });
    expect(m.lists.NATIVE_DIALOGS['features/x/X.tsx']['']).toHaveLength(2);
    expect(Object.keys(m.lists.STYLE_CASTS)).toEqual(['features/x/X.tsx']);
  });
  it('finds a block of four declarations repeated in two stylesheets', () => {
    const block = 'a: 1; b: 2; c: 3; d: 4';
    const m = measure({
      ...DESIGN,
      'features/a/a.css': `.one { ${block} }`,
      'features/b/b.css': `.two { d: 4; c: 3; b: 2; a: 1 }\n.three { a: 1; b: 2; c: 3 }`,
      'features/c/c.css': `.four { ${block}; e: 5 }\n.same { ${block} }\n.same-again { ${block} }`,
    });
    expect(Object.keys(m.lists.DUPLICATE_BLOCKS).sort()).toEqual([
      'features/a/a.css',
      'features/b/b.css',
      'features/c/c.css',
    ]);
    expect(m.lists.DUPLICATE_BLOCKS['features/b/b.css']).toEqual({ '.two': [expect.any(String)] });
  });
});
