// The Navigateur's stack (openspec: add-browser-app, « Précédent et Suivant »; design.md, decision 14): pushed,
// replaced, moved; the entries after dropped by a new page, kept by the next one itself; a replacement to a neighbour
// is a move (the tab's own Back); capped; read back from the memory.
import { describe, expect, test } from 'vitest';
import {
  canBack,
  canForward,
  current,
  EMPTY_STACK,
  follow,
  MAX_ENTRIES,
  moveBy,
  push,
  readStack,
  replace,
  stackOf,
  type NavStack,
} from './history';

const A = 'https://a.example/',
  B = 'https://b.example/',
  C = 'https://c.example/',
  D = 'https://d.example/';
const of = (...entries: string[]): NavStack => ({ entries, at: entries.length - 1 });

describe('the ends', () => {
  test('empty, one page: neither back nor forward', () => {
    for (const s of [EMPTY_STACK, stackOf(A)]) {
      expect(canBack(s)).toBe(false);
      expect(canForward(s)).toBe(false);
    }
    expect(current(EMPTY_STACK)).toBeNull();
    expect(stackOf(null)).toBe(EMPTY_STACK);
  });
  test('back then forward, the same stack at each end', () => {
    const s = of(A, B);
    expect(canBack(s) && !canForward(s)).toBe(true);
    const back = moveBy(s, -1);
    expect([current(back), canBack(back), canForward(back)]).toEqual([A, false, true]);
    expect(moveBy(back, -1)).toBe(back);
    const forward = moveBy(back, 1);
    expect(current(forward)).toBe(B);
    expect(moveBy(forward, 1)).toBe(forward);
  });
});

describe('push', () => {
  test('a new page after going back drops the entries after it, as a browser does', () => {
    const s = push(moveBy(moveBy(of(A, B, C), -1), -1), D);
    expect(s).toEqual(of(A, D));
    expect(canForward(s)).toBe(false);
  });
  test('the current page again: nothing; the next entry itself: a step to it, the ones after kept', () => {
    const s = of(A, B, C);
    expect(push(s, C)).toBe(s);
    const back = moveBy(moveBy(s, -1), -1);
    expect(push(back, B)).toEqual({ entries: [A, B, C], at: 1 });
  });
  test('the first page of an empty stack; the oldest forgotten beyond the limit', () => {
    expect(push(EMPTY_STACK, A)).toEqual(of(A));
    let s = EMPTY_STACK;
    for (let i = 0; i < MAX_ENTRIES + 5; i++) s = push(s, `https://p${i}.example/`);
    expect(s.entries).toHaveLength(MAX_ENTRIES);
    expect(s.entries[0]).toBe('https://p5.example/');
    expect(current(s)).toBe(`https://p${MAX_ENTRIES + 4}.example/`);
  });
});

describe('replace and follow', () => {
  test('replace: the current entry only (a redirect, the http fallback), the others kept', () => {
    expect(replace(moveBy(of(A, B, C), -1), D)).toEqual({ entries: [A, D, C], at: 1 });
    expect(replace(EMPTY_STACK, A)).toEqual(of(A));
  });
  test('a page the site pushed (a link): a new entry; replaced (location.replace, replaceState): the current one', () => {
    expect(follow(of(A), B, 'push')).toEqual(of(A, B));
    expect(follow(of(A, B), C, 'replace')).toEqual(of(A, C));
  });
  test('a replacement to the entry before or after: a move (the tab’s own Back, Forward); a traversal elsewhere replaces', () => {
    const s = of(A, B, C);
    const back = follow(s, B, 'replace');
    expect(back).toEqual({ entries: [A, B, C], at: 1 });
    expect(follow(back, C, 'traverse')).toEqual(s);
    expect(follow(back, D, 'traverse')).toEqual({ entries: [A, D, C], at: 1 });
    expect(follow(s, C, 'replace')).toBe(s);
  });
});

test('read back from the memory: kept when sound, else none', () => {
  expect(readStack({ entries: [A, B], at: 0 })).toEqual({ entries: [A, B], at: 0 });
  expect(readStack({ entries: [], at: -1 })).toEqual(EMPTY_STACK);
  for (const bad of [null, 'x', { entries: [A], at: 1 }, { entries: [A, 3], at: 0 }, { entries: [A] }, { at: 0 }])
    expect(readStack(bad)).toBe(EMPTY_STACK);
});
