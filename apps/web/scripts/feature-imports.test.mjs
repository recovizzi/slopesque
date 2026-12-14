import { describe, expect, it } from 'vitest';
import { featureImportProblems } from './feature-imports.mjs';

const check = (files, allowed) => featureImportProblems(Object.keys(files), f => files[f], allowed);
const FILES = {
  'features/b/api.ts': 'export const b = 1;',
  'features/b/inner/thing.ts': 'export const t = 1;',
  'features/b/inner/index.ts': 'export * from "./thing";',
};

describe("the features' public surfaces", () => {
  it('accepts a feature itself, the top-level files of another, the shell, design/ and a test reaching inside', () => {
    expect(
      check({
        ...FILES,
        'features/a/A.tsx': [
          "import { b } from '../b/api';",
          "import { t } from './deep/own';",
          "import { x } from '../../app/store';",
        ].join('\n'),
        'features/a/deep/own.ts': "import { b } from '../../b/api.js';",
        'features/a/A.test.tsx': "import { t } from '../b/inner/thing';",
        'app/Shell.tsx': "import { t } from '../features/b/inner/thing';",
      }),
    ).toEqual([]);
  });
  it('refuses a file inside a sub-folder of another feature, a folder entry included', () => {
    const p = check({
      ...FILES,
      'features/a/A.tsx': "import { t } from '../b/inner/thing';",
      'features/a/deep/B.tsx': "import { t } from '../../b/inner';\nimport('../../b/inner/thing.js');",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(/^features\/a\/A\.tsx:1: imports features\/b\/inner\/thing, inside features\/b\/inner\//);
    expect(p[1]).toMatch(/^features\/a\/deep\/B\.tsx:1: imports features\/b\/inner, inside features\/b\/inner\//);
    expect(p[2]).toMatch(/B\.tsx:2: imports features\/b\/inner\/thing\.js/);
  });
  it('leaves a stylesheet and the targets another check governs to it', () => {
    expect(
      check({
        'features/apps/open.ts': '',
        'features/apps/inner/x.ts': '',
        'features/cards/inner/y.ts': '',
        'features/richtext/editor/index.ts': '',
        'features/draw/editor/index.ts': '',
        'features/draw/app/storage/index.ts': '',
        'features/book/home/Home.tsx': '',
        'features/b/inner/b.css': '',
        'features/a/A.tsx': [
          "import '../b/inner/b.css';",
          "import { x } from '../apps/inner/x';",
          "import { y } from '../cards/inner/y';",
          "import { e } from '../richtext/editor';",
          "import { d } from '../draw/editor';",
          "import { s } from '../draw/app/storage';",
          "import { h } from '../book/home/Home';",
        ].join('\n'),
      }),
    ).toEqual([]);
  });
  it('lets a named pair through and fails the pair no import uses, or that has no reason', () => {
    const files = { ...FILES, 'features/a/A.tsx': "import { t } from '../b/inner/thing';" };
    expect(check(files, { 'features/a': { 'features/b/inner': 'why' } })).toEqual([]);
    expect(check(files, { 'features/a': { 'features/b/inner': 'why', 'features/b/other': 'why' } })).toEqual([
      'scripts/source-allowlist.mjs: CROSS_IMPORTS features/a -> features/b/other matches nothing any more: remove it',
    ]);
    expect(check(files, { 'features/a': { 'features/b/inner': ' ' } })[0]).toMatch(/has no reason/);
    expect(check(files, { 'features/c': { 'features/b/inner': 'why' } })).toHaveLength(2);
  });
});
