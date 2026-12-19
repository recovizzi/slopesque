import { describe, expect, it } from 'vitest';
import {
  BUDGET,
  engineChunks,
  labOnlyModules,
  labProblems,
  licenceProblems,
  readerProblems,
  weightProblems,
} from './built.mjs';

const info = (engine, reader) => ({
  sizes: { reader, entries: { index: { gzip: engine, files: ['index.js', 'post-x.js'] } } },
});

describe("the engine's weight", () => {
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

describe("three.js's licence notice", () => {
  const notice = '/** @license Copyright 2010-2024 Three.js Authors SPDX-License-Identifier: MIT */';

  it('accepts files that carry it', () => {
    expect(licenceProblems({ 'reader.iife.js': `${notice}var a=1;`, 'esm/engine-x.js': `${notice}export{}` })).toEqual(
      [],
    );
  });

  it('names the file that lacks it', () => {
    const problems = licenceProblems({ 'reader.iife.js': `${notice}var a=1;`, 'esm/engine-x.js': 'export{}' });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('esm/engine-x.js');
    expect(problems[0]).toContain('Three.js Authors');
  });

  it('fails a notice cut short', () => {
    expect(licenceProblems({ 'reader.iife.js': '/** Three.js Authors */' })[0]).toContain(
      'SPDX-License-Identifier: MIT',
    );
  });
});

describe("the engine's chunks", () => {
  it('checks the chunk that bundles three.js', () => {
    const chunks = engineChunks(info(BUDGET, 0));
    expect(chunks.files).toEqual([]);
    expect(chunks.problems[0]).toContain('no engine-* chunk');
    const named = { sizes: { entries: { index: { files: ['index.js', 'engine-x.js'] } } } };
    expect(engineChunks(named)).toEqual({ files: ['engine-x.js'], problems: [] });
  });

  it('says a missing entry without throwing', () => {
    expect(engineChunks({ sizes: { entries: {} } }).files).toEqual([]);
    expect(engineChunks(null).problems).toHaveLength(1);
  });
});

describe("the reader's own files", () => {
  const notice = '/** @license Brand glyphs from Simple Icons 16.41.0, CC0-1.0. */';

  it('accepts a reader that keeps its brand glyphs’ notice and never names the game', () => {
    expect(readerProblems({ 'reader.iife.js': `${notice}var a=1;`, 'reader.css': '.a{}' })).toEqual([]);
  });

  it('names a reader without the notice, and any file that names the game', () => {
    const problems = readerProblems({ 'reader.iife.js': 'var a="SloPesque";', 'reader.css': '/* slopesque */' });
    expect(problems).toHaveLength(3);
    expect(problems.filter(p => p.includes('names the game'))).toHaveLength(2);
    expect(problems.find(p => p.includes('notice'))).toContain('Simple Icons');
  });
});

describe('the Lab, kept out of the reader', () => {
  const root = '/repo/packages/book-reader';
  const at = f => `${root}/${f}`;
  const three = f => `/repo/node_modules/.pnpm/three@0.170.0/node_modules/three/examples/jsm/${f}`;
  const chunk = (fileName, moduleIds, imports = [], name = null) => ({
    fileName,
    name: name ?? fileName.replace(/[-.].*$/, ''),
    isEntry: name !== null,
    imports,
    dynamicImports: [],
    moduleIds,
  });
  // as the ESM build gives them: the lab's entry shares the engine and the demo with the others
  const chunks = [
    chunk('index.js', [at('src/index.ts')], ['engine-x.js'], 'index'),
    chunk('demo.js', [at('src/demo/index.ts')], ['engine-x.js'], 'demo'),
    chunk(
      'lab.js',
      [at('src/lab/index.ts'), three('postprocessing/GTAOPass.js')],
      ['engine-x.js', 'fixtures-x.js'],
      'lab',
    ),
    chunk('fixtures-x.js', [at('src/demo/fixtures.ts')]),
    chunk('engine-x.js', [at('src/engine/engine.ts'), three('postprocessing/EffectComposer.js')]),
  ];

  it('finds what only the lab entry loads, through its chunks', () => {
    expect(labOnlyModules(chunks)).toEqual([
      at('src/lab/index.ts'),
      three('postprocessing/GTAOPass.js'),
      at('src/demo/fixtures.ts'),
    ]);
    expect(labOnlyModules(chunks.filter(c => c.name !== 'lab'))).toEqual([]);
  });

  it('follows a dynamic import as a static one', () => {
    const lazy = chunks.map(c => (c.name === 'index' ? { ...c, imports: [], dynamicImports: ['engine-x.js'] } : c));
    expect(labOnlyModules(lazy)).not.toContain(at('src/engine/engine.ts'));
  });

  it('accepts a reader of the engine alone', () => {
    const reader = [
      at('src/standalone/main.ts'),
      at('src/engine/engine.ts'),
      three('postprocessing/EffectComposer.js'),
    ];
    expect(labProblems(reader, labOnlyModules(chunks), root)).toEqual([]);
  });

  it('names each module of the Lab in the reader: its sources, what only it loads, Tweakpane', () => {
    const reader = [
      at('src/standalone/main.ts'),
      at('src/lab/fold-check.ts'),
      three('postprocessing/GTAOPass.js'),
      '/repo/node_modules/.pnpm/tweakpane@4.0.5/node_modules/tweakpane/dist/tweakpane.js',
      '/repo/node_modules/.pnpm/@tweakpane+core@2.0.5/node_modules/@tweakpane/core/dist/index.js',
    ];
    const problems = labProblems(reader, labOnlyModules(chunks), root);
    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain('dist/reader.iife.js: bundles src/lab/fold-check.ts');
    expect(problems[1]).toContain('three/examples/jsm/postprocessing/GTAOPass.js');
    expect(problems[2]).toContain('node_modules/tweakpane/');
    expect(problems[3]).toContain('node_modules/@tweakpane/core/');
  });
});
