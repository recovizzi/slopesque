import { describe, expect, it } from 'vitest';
import { BUDGET, engineChunks, licenceProblems, readerProblems, weightProblems } from './built.mjs';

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
