import { describe, expect, it } from 'vitest';
import { literals, orphanClasses, selectedClasses } from './orphan-classes.mjs';

const scan = files => orphanClasses(Object.keys(files), f => files[f]);

describe('the string literals of a source', () => {
  it('reads quoted strings and the chunks of a template, its nested strings too, comments left out', () => {
    const { strings, prefixes } = literals(
      "const a = 'x y';\n// 'gone'\n/* \"gone\" */\nconst b = `t ${c ? 'is-on' : \"off\"} u-${k} ${`w`}`;",
    );
    expect(strings).toEqual(['x y', 't ', 'is-on', 'off', ' u-', ' ', 'w', '']);
    expect(prefixes).toEqual(['u-']);
  });
  it('keeps an object of a template expression and closes a quote on its line', () => {
    const { strings } = literals("const s = `${f({ a: 'in' })} out`;\n<p>L'équipe</p>\nconst t = 'next';");
    expect(strings).toEqual(['', 'in', ' out', 'next']);
  });
  it('takes as a prefix only a word that ends with a dash, right before ${', () => {
    expect(literals('`is-${a} t${b} x-y-${c}`').prefixes).toEqual(['is-', 'x-y-']);
  });
});

describe('classes no source writes', () => {
  it('reads the classes of a selector, outside attribute selectors and quoted values', () => {
    expect(selectedClasses('.a.b > .c:not(.d) [href$=\'.png\'] [data-x=".e"]')).toEqual(['a', 'b', 'c', 'd']);
  });
  it('finds a selector left behind by a renamed class, with its place', () => {
    const found = scan({
      'features/d/d.css': '.d-seat {}\n.d-seat.col-band { fill: red }',
      'features/d/D.tsx': "const k = <g className={cls('d-seat', 'd-col-band')} />;",
    });
    expect(Object.keys(found)).toEqual(['features/d/d.css']);
    expect(found['features/d/d.css']['col-band']).toEqual([
      'features/d/d.css:2: « .d-seat.col-band » selects .col-band',
    ]);
  });
  it('accepts a class written in a string, a template, classList or a selector string, and by a prefix', () => {
    expect(
      scan({
        'features/x/x.css': '.a .b, .c.is-on, .d-big, .e:hover, .f',
        'features/x/X.tsx': "el.classList.add('a'); <i className=\"b\" />; q.closest('.f');",
        'features/x/y.ts': 'const s = `c is-${on} d-${size}`; const t = `x ${y ? "e" : ""}`;',
      }),
    ).toEqual({});
  });
  it('does not count a class written only in a test or a comment', () => {
    const found = scan({
      'features/x/x.css': '.a, .b {}',
      'features/x/X.test.tsx': "const a = 'a';",
      'features/x/X.tsx': "// 'b'\nconst z = 0;",
    });
    expect(Object.keys(found['features/x/x.css'])).toEqual(['a', 'b']);
  });
});
