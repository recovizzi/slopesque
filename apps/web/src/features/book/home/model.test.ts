// The home's words and order: the search without case or accents on the title and the author, the filters and their
// chips, the orders, « il y a 2 h », the badges of an online copy.
import { DAY_MS } from '@slopesque/book';
import { describe, expect, it } from 'vitest';
import type { ProjectMeta } from '../storage';
import { editedAgo, filterChips, NO_FILTERS, pagesLabel, publishBadge, shownBooks, sizeOf, stateOf } from './model';

const NOW = Date.parse('2026-12-14T12:00:00.000Z');
const iso = (ms: number) => new Date(ms).toISOString();

function meta(o: Partial<ProjectMeta> & { id: string }): ProjectMeta {
  return {
    title: 'Livre',
    author: 'Léa',
    shape: 'square',
    updatedAt: iso(NOW - DAY_MS),
    createdAt: iso(NOW - 10 * DAY_MS),
    currentPageName: 'Couverture',
    pageCount: 14,
    bytes: 1000,
    backupAt: null,
    thumb: null,
    publish: { state: 'draft', bookId: null, name: null, url: null, at: null, expiresAt: null, buildHash: null },
    ...o,
  };
}
const online = (at: number, end: number) => ({
  state: 'published' as const,
  bookId: '0f8fad5b-d9cb-469f-a165-70867728950e',
  name: 'pipo',
  url: null,
  at: iso(at),
  expiresAt: iso(end),
  buildHash: 'ab'.repeat(32),
});

const BOOKS = [
  meta({ id: 'a', title: 'Élève modèle', createdAt: iso(NOW - 3 * DAY_MS), updatedAt: iso(NOW - 2 * DAY_MS) }),
  meta({ id: 'b', title: 'Pipo', author: 'ÉLÈVE', shape: 'portrait', updatedAt: iso(NOW - 3600_000) }),
  meta({
    id: 'c',
    title: 'Arbre',
    shape: 'landscape',
    updatedAt: iso(NOW - 5 * DAY_MS),
    publish: online(NOW - 4 * DAY_MS, NOW + 20 * DAY_MS),
  }),
];
const ids = (l: ProjectMeta[]) => l.map(m => m.id);

describe('the books shown', () => {
  it('finds the title and the author without case or accents', () => {
    expect(ids(shownBooks(BOOKS, 'eleve', NO_FILTERS, NOW))).toEqual(['b', 'a']);
    expect(ids(shownBooks(BOOKS, '', NO_FILTERS, NOW))).toEqual(['b', 'a', 'c']);
  });

  it('keeps a format and a state, combined, in the order chosen', () => {
    expect(ids(shownBooks(BOOKS, '', { ...NO_FILTERS, shape: 'portrait' }, NOW))).toEqual(['b']);
    expect(ids(shownBooks(BOOKS, '', { ...NO_FILTERS, state: 'published' }, NOW))).toEqual(['c']);
    expect(ids(shownBooks(BOOKS, '', { ...NO_FILTERS, state: 'draft', shape: 'landscape' }, NOW))).toEqual([]);
    expect(ids(shownBooks(BOOKS, '', { ...NO_FILTERS, sort: 'title' }, NOW))).toEqual(['c', 'a', 'b']);
    expect(ids(shownBooks(BOOKS, '', { ...NO_FILTERS, sort: 'created' }, NOW))).toEqual(['a', 'b', 'c']);
  });

  it('shows each active filter as a chip, never the order', () => {
    expect(filterChips(NO_FILTERS)).toEqual([]);
    expect(filterChips({ shape: 'square', state: 'expired', sort: 'title' })).toEqual([
      { key: 'shape', label: 'Carré' },
      { key: 'state', label: 'Expiré' },
    ]);
  });
});

describe('a card’s words', () => {
  it('says when it was edited', () => {
    expect(editedAgo(iso(NOW - 10_000), NOW)).toBe('à l’instant');
    expect(editedAgo(iso(NOW - 5 * 60_000), NOW)).toBe('il y a 5 min');
    expect(editedAgo(iso(NOW - 2 * 3600_000), NOW)).toBe('il y a 2 h');
    expect(editedAgo(iso(NOW - 3 * DAY_MS), NOW)).toBe('il y a 3 j');
    expect(editedAgo('2026-11-03T10:00:00.000Z', NOW)).toBe('le 3 nov.');
  });

  it('gives the badge of its online copy', () => {
    const at = NOW - 18 * DAY_MS;
    expect(publishBadge(BOOKS[0] as ProjectMeta, NOW)).toBeNull();
    expect(
      publishBadge(meta({ id: 'x', updatedAt: iso(at - 1), publish: online(at, NOW + 12 * DAY_MS) }), NOW),
    ).toEqual({ tone: 'ok', icon: 'globe', text: 'En ligne · encore 12 j' });
    expect(
      publishBadge(meta({ id: 'x', updatedAt: iso(at + 1), publish: online(at, NOW + 12 * DAY_MS) }), NOW)?.text,
    ).toBe('En ligne · modifié depuis');
    expect(
      publishBadge(meta({ id: 'x', updatedAt: iso(at - 1), publish: online(at, NOW + 2 * DAY_MS) }), NOW)?.text,
    ).toBe('Expire dans 2 j');
    const gone = meta({ id: 'x', updatedAt: iso(at - 1), publish: online(at, Date.parse('2026-12-03T09:00:00Z')) });
    expect(stateOf(gone, NOW)).toBe('expired');
    expect(publishBadge(gone, NOW)?.text).toBe('Hors ligne depuis le 3 déc.');
  });

  it('gives its size and its interior pages', () => {
    expect(sizeOf('square')).toBe('21,6 × 21,6 cm');
    expect(sizeOf('portrait')).toBe('20,3 × 25,4 cm');
    expect(sizeOf('landscape')).toBe('25,4 × 20,3 cm');
    expect(pagesLabel(BOOKS[0] as ProjectMeta)).toBe('12 p.');
  });
});
