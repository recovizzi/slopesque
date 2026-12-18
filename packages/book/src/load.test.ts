import { describe, expect, it } from 'vitest';
import { loadBook, loadPage, reconcilePages } from './load.js';
import { EMPTY_SOUND_PLAN } from './schema/sound.js';
import { PAGE_TURN_NONE, PAGE_TURN_RUSTLE, pageTurnOf } from './sound/edit.js';
import { book, json, pages, sound, ulid } from './test-support.js';

describe('loadBook', () => {
  it('reads a stored book', () => {
    const r = loadBook(json(book()));
    expect(r).toEqual({ ok: true, value: book(), repaired: false });
  });
  it('says what the schema refuses', () => {
    const r = loadBook({ ...book(), slug: 'Bad Slug', title: '' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.map(i => i.split(':')[0])).toEqual(expect.arrayContaining(['slug', 'title']));
  });
  it('reads a book kept before the « à vérifier » flag: its pages unflagged', () => {
    const b = book();
    const old = { ...json(b), pages: b.pages.map(({ review: _, ...ref }) => ref) };
    expect(loadBook(old)).toEqual({ ok: true, value: b, repaired: false });
    const flagged = { ...b, pages: b.pages.map(p => ({ ...p, review: true })) };
    expect(loadBook(json(flagged))).toMatchObject({ ok: true, value: flagged });
    expect(loadBook({ ...json(b), pages: [3, ...b.pages] }).ok).toBe(false);
  });
  it("reads a book kept before the link's description: an empty one", () => {
    const b = book();
    const { description: _, ...presentation } = b.presentation;
    expect(loadBook({ ...json(b), presentation })).toEqual({ ok: true, value: b, repaired: false });
  });
  it('reads a book of version 1 as hard bound, at version 2; refuses a newer one', () => {
    const b = book();
    const { binding: _, ...v1 } = { ...json(b), schemaVersion: 1 };
    expect(loadBook(v1)).toEqual({ ok: true, value: b, repaired: false });
    expect(b.binding).toEqual({ kind: 'hardcover' });
    expect(loadBook({ ...v1, schemaVersion: 3 }).ok).toBe(false);
  });
  it('refuses what is not an object', () => {
    for (const x of [null, 3, 'book', [], undefined]) expect(loadBook(x).ok).toBe(false);
  });
  it('repairs and says so', () => {
    const b = book();
    const r = loadBook({
      ...json(b),
      lastEditedPageId: sound('effect').id,
      pages: b.pages.map(p => ({ ...p, role: p.role === 'interior' ? 'filler' : p.role })),
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.repaired).toBe(true);
      expect(r.value.pages.filter(p => p.role === 'filler')).toHaveLength(1);
    }
  });
  it('refuses what cannot be repaired', () => {
    const b = book();
    const r = loadBook({ ...json(b), pages: b.pages.filter((_, i) => i !== 2) });
    expect(r).toEqual({ ok: false, issues: ['pages: an odd number of interior pages'] });
  });
  it('closes the holes of the sound plan', () => {
    const b = book();
    const cue = { pageId: ulid(9), ambianceSoundId: null, silence: true, effectSoundId: null };
    const r = loadBook({ ...json(b), sound: { ...b.sound, cues: [cue] } });
    expect(r.ok && r.repaired && r.value.sound.cues).toEqual([]);
  });
  it('reads a book kept before the page turn’s choice: none by default, the reader’s own rustle', () => {
    expect(pageTurnOf(EMPTY_SOUND_PLAN)).toBe(PAGE_TURN_NONE);
    const b = book();
    const { pageTurnSoundId: _, ...older } = { ...b.sound, pageTurnSound: true };
    const r = loadBook({ ...json(b), sound: older });
    expect(r).toEqual({ ok: true, value: { ...b, sound: { ...older, pageTurnSoundId: null } }, repaired: false });
    expect(r.ok && pageTurnOf(r.value.sound)).toBe(PAGE_TURN_RUSTLE);
  });
});

describe('loadPage', () => {
  const b = book();
  const page = pages()[1];
  it('reads a stored page, its drawing through the drawing model', () => {
    const r = loadPage(json(page), b);
    expect(r).toEqual({ ok: true, value: page, repaired: false });
  });
  it('gives the drawing issues, prefixed', () => {
    const r = loadPage({ ...json(page), draw: { v: 2 } }, b);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.every(i => i.startsWith('draw.'))).toBe(true);
  });
  it('gives the page issues', () => {
    expect(loadPage({ ...json(page), name: '' }, b).ok).toBe(false);
    expect(loadPage(null, b).ok).toBe(false);
    expect(loadPage({ ...json(page), role: 'cover-front' }, b).ok).toBe(false);
  });
  it('repairs a reference to a layer that is gone', () => {
    const r = loadPage({ ...json(page), important: ['gone'], mainText: 'gone' }, b);
    expect(r.ok && r.repaired && r.value.important).toEqual([]);
  });
});

describe('reconcilePages', () => {
  const b = book();
  it('finds the missing pages and the orphan files', () => {
    const ids = b.pages.map(p => p.id);
    expect(reconcilePages(b, ids)).toEqual({ missing: [], orphans: [] });
    expect(reconcilePages(b, [...ids.slice(1), 'stray'])).toEqual({ missing: [ids[0]], orphans: ['stray'] });
  });
});
