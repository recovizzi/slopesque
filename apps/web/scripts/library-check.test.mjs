import { describe, expect, it } from 'vitest';
import { libraryProblems } from './library-check.mjs';

const found = { RESTYLE: { 'a.css': { '.btn': ["a.css:3: « .btn » styles the library's .btn"] } } };

describe("the library's guardrails against the named exceptions", () => {
  it('fails each place of a finding that is no exception, naming the list to add it to', () => {
    const p = libraryProblems(found, {});
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/^a\.css:3: .*RESTYLE in scripts\/source-allowlist\.mjs/);
  });
  it('accepts a finding with a named exception (a detail, or a whole key)', () => {
    expect(libraryProblems(found, { RESTYLE: { 'a.css': { '.btn': 'why not' } } })).toEqual([]);
    expect(
      libraryProblems({ NO_KIT: { useX: { '': ['design/index.ts: useX'] } } }, { NO_KIT: { useX: 'a hook' } }),
    ).toEqual([]);
  });
  it('refuses an exception without a reason, blank or not a string', () => {
    expect(libraryProblems(found, { RESTYLE: { 'a.css': { '.btn': '  ' } } })).toHaveLength(2);
    const p = libraryProblems(found, { RESTYLE: { 'a.css': { '.btn': '' } } });
    expect(p.some(x => /has no reason/.test(x))).toBe(true);
  });
  it('fails an exception that matches nothing any more', () => {
    const p = libraryProblems(found, {
      RESTYLE: { 'a.css': { '.btn': 'ok', '.gone': 'old' }, 'b.css': { '.x': 'old' } },
    });
    expect(p).toHaveLength(2);
    expect(p.join('\n')).toMatch(/RESTYLE a\.css « \.gone » matches nothing any more/);
    expect(p.join('\n')).toMatch(/RESTYLE b\.css « \.x » matches nothing any more/);
  });
  it('ignores a list the findings do not have', () => {
    expect(libraryProblems({}, { RESTYLE: { 'a.css': { '.btn': 'x' } } })).toEqual([]);
  });
});
