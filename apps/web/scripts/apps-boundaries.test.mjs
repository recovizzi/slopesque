import { describe, expect, it } from 'vitest';
import { appsBoundaryProblems } from './apps-boundaries.mjs';

const check = (files, allowed) => appsBoundaryProblems(Object.keys(files), f => files[f], allowed);

describe("the applications mode's boundary", () => {
  it('accepts its public surface, the mode itself and the shell', () => {
    expect(
      check({
        'features/poll/memory.ts': [
          "import { appSlot } from '../apps/api';",
          "import { isString } from '../apps/guards';",
          "import { openApp } from '../apps/open';",
          "import { appOf } from '../apps/catalog';",
        ].join('\n'),
        'features/poll/app.test.tsx': "const { resetApps } = await import('../apps/testing');",
        'features/apps/Rail.tsx': "import { useApps } from './store';",
        'app/App.tsx': "import { useApps } from '../features/apps/store';",
      }),
    ).toEqual([]);
  });
  it('refuses its inner files: the store, the model, the memory cache, the shell parts', () => {
    const p = check({
      'features/draw/DrawApp.tsx': [
        "import { useApps } from '../apps/store';",
        "import { NO_APPS } from '../apps/model';",
        "export { x } from '../apps/memory';",
      ].join('\n'),
      'features/browser/x.test.tsx': "const { useApps } = await import('../apps/store');",
    });
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/^features\/draw\/DrawApp\.tsx:1: imports features\/apps\/store/);
    expect(p[1]).toMatch(/DrawApp\.tsx:2: .*features\/apps\/model/);
    expect(p[3]).toMatch(/x\.test\.tsx:1: .*features\/apps\/store/);
  });
  it('lets a named exception through', () => {
    expect(
      check(
        { 'features/draw/DrawApp.tsx': "import { useApps } from '../apps/store';" },
        { 'features/draw/DrawApp.tsx': 'why' },
      ),
    ).toEqual([]);
  });
  it('fails an exception that matches nothing any more', () => {
    const p = check(
      { 'features/draw/DrawApp.tsx': "import { appSlot } from '../apps/api';" },
      { 'features/draw/DrawApp.tsx': 'why' },
    );
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/APPS_INNER: features\/draw\/DrawApp\.tsx no longer/);
  });
});
