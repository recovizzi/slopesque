import { describe, expect, it } from 'vitest';
import {
  controlProblems,
  cssColourProblems,
  deepDesignImportProblems,
  domBuildProblems,
  effectEventProblems,
  htmlProblems,
  reducedMotionProblems,
  styleListProblems,
  tsSourceProblems,
} from './source-checks.mjs';
import { classWords, lineOf, listSources, stripCss, stripTs, stripTsKeepUrls } from './source-scan.mjs';
import { withSrc } from './test-src.mjs';

const run = (check, files, ...args) => check(Object.keys(files), f => files[f], ...args);

describe('source-scan', () => {
  it('blanks comments and keeps lines and offsets', () => {
    expect(stripCss('a /* x\ny */ b')).toBe('a     \n     b');
    expect(stripTs('a // x\nb /* y */')).toBe('a \nb        ');
    expect(stripTsKeepUrls("const u = 'http://x'; // c")).toBe("const u = 'http://x';     ");
    expect(lineOf('a\nb\nc', 4)).toBe(3);
  });
  it('lists the .ts, .tsx and .css files of a tree', () => {
    withSrc({ 'a/x.ts': '', 'a/b/y.css': '', 'c.tsx': '', 'd.json': '' }, src =>
      expect(listSources(src).sort()).toEqual(['a/b/y.css', 'a/x.ts', 'c.tsx']),
    );
  });
  it('reads class words from strings, templates and cls(), and cls( only on demand', () => {
    const code = "<a className=\"a b\" /> <b className={cx('c', on && 'd', `e ${x}`)} /> {cls('f')}";
    expect(classWords(code).map(x => x.w)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(classWords(code, { calls: false }).map(x => x.w)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

describe('HTML built as text', () => {
  it('refuses innerHTML in a .ts and a .tsx, not in a stylesheet, and counts the allowed ones', () => {
    const files = {
      'a.ts': 'x.innerHTML = 1;',
      'b.tsx': '<i dangerouslySetInnerHTML={y} />',
      'c.css': '/* innerHTML */',
    };
    expect(run(htmlProblems, files, {})).toHaveLength(2);
    expect(run(htmlProblems, files, { 'a.ts': [1, 'why'], 'b.tsx': [1, 'why'] })).toEqual([]);
  });
  it('fails an exception that matches nothing or has fewer occurrences than its count', () => {
    const p = run(htmlProblems, { 'a.ts': 'x.innerHTML = 1;' }, { 'a.ts': [2, 'why'], 'gone.ts': [1, 'why'] });
    expect(p).toHaveLength(2);
    expect(p.join('\n')).toMatch(/gone\.ts has no HTML built as text any more/);
    expect(p.join('\n')).toMatch(/a\.ts has 1 occurrence\(s\) left: lower its count to 1/);
  });
});

describe('colours in a stylesheet', () => {
  it('refuses a literal outside a custom property, a named colour too', () => {
    const p = run(cssColourProblems, {
      'f/f.css': '.a { color: #fff; }\n.b { background: rgba(0, 0, 0, .5) }\n.c { border: 1px solid red }',
    });
    expect(p).toHaveLength(3);
    expect(p[1]).toMatch(/^f\/f\.css:2: colour literal in « background: rgba/);
  });
  it('accepts tokens, custom properties, a colour computed from a variable, comments, the tokens sheet', () => {
    expect(
      run(cssColourProblems, {
        'f/f.css':
          ':root { --felt: #0a5; }\n.a { color: var(--ink); background: rgba(var(--c), .5); }\n/* color: red */\n.b { border-color: transparent; font-family: Redwood }',
        'design/tokens/tokens.css': ':root { color: #fff }',
      }),
    ).toEqual([]);
  });
});

describe('colours and stylesheet imports in TypeScript', () => {
  const none = { COLOURS_TS: {}, CSS_IMPORTS: {} };
  it('refuses a colour literal and a stylesheet import, not in a test, a comment or a computed hue', () => {
    const p = run(
      tsSourceProblems,
      {
        'f/a.ts': "const c = '#ff0000';",
        'f/b.tsx': "import './b.css';\nimport s from './s.css';",
        'f/c.test.ts': "const c = '#ff0000'; import './c.css';",
        'f/d.ts': "// '#fff'\nconst h = `hsl(${hue} 50% 50%)`; const u = 'http://x';",
        'app/styles.ts': "import './x.css';",
      },
      none,
    );
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/^f\/a\.ts:1: colour literal « #ff0000/);
    expect(p[1]).toMatch(/^f\/b\.tsx: imports a stylesheet/);
  });
  it('honours the counted exceptions and fails the stale ones', () => {
    const files = { 'f/a.ts': "const c = ['#ff0000', '#00ff00'];" };
    expect(run(tsSourceProblems, files, { COLOURS_TS: { 'f/a.ts': [2, 'why'] }, CSS_IMPORTS: {} })).toEqual([]);
    expect(run(tsSourceProblems, files, { COLOURS_TS: { 'f/a.ts': [3, 'why'] }, CSS_IMPORTS: {} })[0]).toMatch(
      /lower its count to 2/,
    );
    expect(run(tsSourceProblems, files, { COLOURS_TS: { 'f/a.ts': [Infinity, 'why'] }, CSS_IMPORTS: {} })).toEqual([]);
    const p = run(
      tsSourceProblems,
      { 'f/a.ts': '' },
      { COLOURS_TS: { 'f/a.ts': [1, 'why'] }, CSS_IMPORTS: { 'f/a.ts': 'why' } },
    );
    expect(p.join('\n')).toMatch(/no colour literal any more[\s\S]*imports no stylesheet any more/);
  });
});

describe('hand-made controls', () => {
  const lib = new Set(['btn', 'tab', 'modal']);
  it('refuses a raw control, tabs and a library class set by hand, outside design/ and tests', () => {
    const p = run(
      controlProblems,
      {
        'features/x/X.tsx':
          '<button>a</button>\n<div role="tablist" />\n<i className="btn sm" />\n<i className={cx(on && \'modal\')} />\n<i className="mine" />',
        'design/primitives/B.tsx': '<button className="btn" />',
        'features/x/X.test.tsx': '<input />',
      },
      lib,
      {},
    );
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/^features\/x\/X\.tsx:1: <button> written by hand/);
    expect(p[2]).toMatch(/:3: class « btn » set by hand/);
  });
  it('honours a counted exception and fails a stale one', () => {
    const files = { 'features/x/X.tsx': '<input />' };
    expect(run(controlProblems, files, lib, { 'features/x/X.tsx': [1, 'why'] })).toEqual([]);
    expect(run(controlProblems, files, lib, { 'features/x/X.tsx': [2, 'why'] })[0]).toMatch(/lower its count to 1/);
    expect(run(controlProblems, { 'features/x/X.tsx': '' }, lib, { 'features/x/X.tsx': [1, 'why'] })[0]).toMatch(
      /no hand-made control any more/,
    );
  });
});

describe('elements built by hand', () => {
  it('refuses createElement, createRoot and DOMParser, and an upward import of lib/ and design/', () => {
    const p = run(
      domBuildProblems,
      {
        'features/x/X.tsx': "const e = document.createElement('i');\nconst r = createRoot(n);\nnew DOMParser();",
        'lib/a.ts': "import { x } from '../features/x/y';",
        'design/primitives/B.tsx': "import { y } from '../../app/store';",
        'lib/ok.ts': "// document.createElement('i')\nimport { z } from './z';",
        'features/x/X.test.tsx': 'document.createElement("i")',
      },
      {},
    );
    expect(p).toHaveLength(5);
    expect(p[0]).toMatch(/^features\/x\/X\.tsx:1: « document\.createElement\( » builds an element by hand/);
    expect(p[3]).toMatch(/lib\/a\.ts: imports from features\/ or app\//);
  });
  it('honours a file or a directory exception and fails the unused one', () => {
    const files = { 'fx/a.ts': 'document.createElement("i")', 'lib/c.ts': 'createRoot(n)' };
    expect(run(domBuildProblems, files, { 'fx/': 'why', 'lib/c.ts': 'why' })).toEqual([]);
    expect(run(domBuildProblems, files, { 'fx/': 'why', 'lib/c.ts': 'why', 'gone.ts': 'old' })[0]).toMatch(
      /gone\.ts builds no element by hand any more/,
    );
  });
});

describe('effect events', () => {
  it('prefixes each problem with its file', () => {
    const p = run(effectEventProblems, {
      'a.tsx': 'const f = useEffectEvent(() => 1);\nuseLayoutEffect(() => { f(); }, []);',
      'b.test.tsx': 'const f = useEffectEvent(() => 1);\nuseLayoutEffect(() => { f(); }, []);',
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/^a\.tsx:2: /);
  });
});

describe('the library barrel', () => {
  it('refuses an import from inside design/ outside design/ and the kit, a stylesheet and the barrel aside', () => {
    const p = run(deepDesignImportProblems, {
      'features/x/A.tsx':
        "import { Button } from '../../design';\nimport { Modal } from '../../design/composites/Modal';\nimport type { P } from '../../design/primitives/Button';",
      'lib/t.test.tsx': "import { RichText } from '../design/composites/RichText';",
      'app/kit/Icons.tsx': "import { ICONS } from '../../design/primitives/icons';",
      'design/composites/M.tsx': "import { Button } from '../primitives/Button';",
      'app/styles.ts': "import '../design/primitives/button.css';",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(/^features\/x\/A\.tsx:2: imports inside design\//);
    expect(p[2]).toMatch(/^lib\/t\.test\.tsx:1: /);
  });
});

describe('reduced motion', () => {
  it('refuses a copy of the media query outside lib/motion.ts, a test aside', () => {
    const p = run(reducedMotionProblems, {
      'lib/motion.ts': "matchMedia('(prefers-reduced-motion: reduce)')",
      'fx/a.ts': "const r = () => matchMedia('(prefers-reduced-motion: reduce)').matches;",
      'fx/a.test.ts': "matchMedia('(prefers-reduced-motion: reduce)')",
      'features/b.tsx': "// matchMedia('(prefers-reduced-motion: reduce)')\nconst c = reducedMotion();",
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/^fx\/a\.ts:1: /);
  });
});

describe('the stylesheet lists', () => {
  it('names a stylesheet that no list imports, and one listed twice', () => {
    const p = run(styleListProblems, {
      'app/styles.ts': "import '../design/a.css';\nimport '../features/x/x.css';\n// import './no.css';",
      'app/dev-styles.ts': "import './kit/kit.css';\nimport '../features/x/x.css';",
      'design/a.css': '',
      'features/x/x.css': '',
      'app/kit/kit.css': '',
      'features/y/y.css': '',
      'app/no.css': '',
    });
    expect(p).toHaveLength(3);
    expect(p.join('\n')).toMatch(/features\/y\/y\.css: no stylesheet list imports it/);
    expect(p.join('\n')).toMatch(/app\/no\.css: no stylesheet list imports it/);
    expect(p.join('\n')).toMatch(/features\/x\/x\.css: listed 2 times/);
  });
  it('accepts the development pages importing theirs from app/dev-styles.ts', () => {
    expect(
      run(tsSourceProblems, { 'app/dev-styles.ts': "import './kit/kit.css';" }, { COLOURS_TS: {}, CSS_IMPORTS: {} }),
    ).toEqual([]);
    expect(run(styleListProblems, { 'app/dev-styles.ts': "import './kit/kit.css';", 'app/kit/kit.css': '' })).toEqual(
      [],
    );
  });
});
