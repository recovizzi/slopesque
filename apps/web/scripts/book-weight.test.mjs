import { describe, expect, it } from 'vitest';
import { BUDGET, entryChunkProblems, weightProblems } from './book-weight.mjs';

const check = files => entryChunkProblems(Object.keys(files), f => files[f]);
const info = (engine, reader) => ({
  sizes: { reader, entries: { index: { gzip: engine, files: ['index.js', 'post-x.js'] } } },
});

describe("the book's weight", () => {
  it('accepts an engine and a reader within their budget', () => {
    expect(weightProblems(info(BUDGET, 190_000))).toEqual([]);
  });

  it('names the chunks, the size and the budget of an engine too heavy', () => {
    const [problem] = weightProblems(info(260_400, 190_000));
    expect(problem).toContain('index.js + post-x.js');
    expect(problem).toContain('260.4 KB');
    expect(problem).toContain('250.0 KB');
  });

  it('fails a reader too heavy, and sizes missing', () => {
    expect(weightProblems(info(200_000, 251_000))[0]).toContain('reader.iife.js');
    expect(weightProblems(null)[0]).toContain('build the engine first');
    expect(weightProblems({ sizes: {} })[0]).toContain('rebuild');
  });
});

describe("the panel's entry chunk", () => {
  it('accepts the book loaded on demand, a type-only import and a stylesheet', () => {
    expect(
      check({
        'main.tsx':
          "import { App } from './app/App';\nimport '@slopesque/book-reader/control.css';\nconst lab = await import('./features/book/lab/BookLab');",
        'app/App.tsx': "import type { BookEngine } from '@slopesque/book-reader';\nexport const App = 1;",
        'features/book/lab/BookLab.tsx': "import { BookEngine } from '@slopesque/book-reader';",
      }),
    ).toEqual([]);
  });

  it('fails the engine or three reached statically, with the path', () => {
    const problems = check({
      'main.tsx': "import { App } from './app/App';",
      'app/App.tsx': "export * from '../features/book/view';",
      'features/book/view/index.ts':
        "import { BookEngine } from '@slopesque/book-reader/demo';\nimport * as T from 'three';",
    });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain('main.tsx → app/App.tsx → features/book/view/index.ts');
    expect(problems[0]).toContain('@slopesque/book-reader/demo');
    expect(problems[1]).toContain('imports three');
  });
});
