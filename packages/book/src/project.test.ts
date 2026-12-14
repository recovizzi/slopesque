import { describe, expect, it } from 'vitest';
import { squareBook } from './fixtures.js';
import {
  backupDue,
  backupReminderIn,
  copyOfBook,
  copyTitle,
  DAY_MS,
  daysSince,
  daysUntil,
  expiringSoon,
  needsCare,
  projectMeta,
  publishStateOf,
} from './project.js';
import { ProjectMetaSchema } from './schema/meta.js';
import type { Book } from './schema/book.js';
import { ulid } from './test-support.js';

const T0 = Date.parse('2026-12-14T10:00:00.000Z');
const iso = (t: number) => new Date(t).toISOString();
const published = (book: Book, lastAt: number, expiresAt: number): Book => ({
  ...book,
  publish: {
    bookId: '0f8fad5b-d9cb-469f-a165-70867728950e',
    name: 'pipo-le-nuage',
    lastAt: iso(lastAt),
    lastBuildHash: 'abc',
    expiresAt: iso(expiresAt),
  },
});

describe('publishStateOf', () => {
  const { book } = squareBook();
  it('says a draft, online, changed since, expired', () => {
    expect(publishStateOf(null, book.updatedAt, T0)).toBe('draft');
    const p = published(book, T0 + 1000, T0 + 30 * DAY_MS).publish;
    expect(publishStateOf(p, book.updatedAt, T0 + 2000)).toBe('published');
    expect(publishStateOf(p, iso(T0 + 5000), T0 + 6000)).toBe('published-dirty');
    expect(publishStateOf(p, book.updatedAt, T0 + 30 * DAY_MS)).toBe('expired');
  });
});

describe('projectMeta', () => {
  it('sums up a book for the index, valid by its schema', () => {
    const { book } = squareBook();
    const meta = projectMeta(book, { bytes: 1234.4, thumb: null, now: T0 });
    expect(ProjectMetaSchema.parse(meta)).toEqual(meta);
    expect(meta).toMatchObject({
      id: book.id,
      title: 'Pipo le petit nuage',
      shape: 'square',
      currentPageName: 'Page 1',
      pageCount: 6,
      bytes: 1234,
      backupAt: null,
    });
    expect(meta.publish).toEqual({
      state: 'draft',
      bookId: null,
      name: null,
      url: null,
      at: null,
      expiresAt: null,
      buildHash: null,
    });
  });
  it('carries the online copy, its address when given', () => {
    const b = published(squareBook().book, T0, T0 + 12 * DAY_MS);
    const meta = projectMeta(b, { bytes: 0, thumb: null, now: T0 + 1, url: 'http://127.0.0.1/pipo-le-nuage/' });
    expect(meta.publish).toMatchObject({
      state: 'published',
      name: 'pipo-le-nuage',
      url: 'http://127.0.0.1/pipo-le-nuage/',
    });
  });
});

describe('the reminders', () => {
  const base = { createdAt: iso(T0), updatedAt: iso(T0), backupAt: null };
  it('counts whole days', () => {
    expect(daysSince(iso(T0), T0 + 2.5 * DAY_MS)).toBe(2);
    expect(daysSince(iso(T0 + DAY_MS), T0)).toBe(0);
    expect(daysUntil(iso(T0 + 2.1 * DAY_MS), T0)).toBe(3);
    expect(daysUntil(iso(T0), T0 + 1)).toBe(0);
  });
  it('asks for a backup of a book never backed up after 30 days, not before', () => {
    expect(backupDue(base, T0 + 29 * DAY_MS)).toBe(false);
    expect(backupReminderIn(base, T0 + 27 * DAY_MS)).toBe(3);
    expect(backupDue(base, T0 + 30 * DAY_MS)).toBe(true);
    expect(backupReminderIn(base, T0 + 40 * DAY_MS)).toBe(0);
  });
  it('counts from the last backup, and not at all when nothing changed since', () => {
    const saved = { ...base, backupAt: iso(T0 + DAY_MS) };
    expect(backupDue(saved, T0 + 60 * DAY_MS)).toBe(false);
    expect(backupReminderIn(saved, T0 + 60 * DAY_MS)).toBeNull();
    const changed = { ...saved, updatedAt: iso(T0 + 2 * DAY_MS) };
    expect(backupDue(changed, T0 + 30 * DAY_MS)).toBe(false);
    expect(backupDue(changed, T0 + 31 * DAY_MS)).toBe(true);
  });
  it('warns of an online copy ending within 3 days, not of one ended', () => {
    const meta = (expires: number) =>
      projectMeta(published(squareBook().book, T0, expires), { bytes: 0, thumb: null, now: T0 });
    expect(expiringSoon(meta(T0 + 4 * DAY_MS), T0)).toBe(false);
    expect(expiringSoon(meta(T0 + 3 * DAY_MS), T0)).toBe(true);
    expect(expiringSoon(meta(T0 + DAY_MS), T0 + 2 * DAY_MS)).toBe(false);
    expect(needsCare(meta(T0 + 2 * DAY_MS), T0)).toBe(true);
    expect(needsCare(projectMeta(squareBook().book, { bytes: 0, thumb: null, now: T0 }), T0)).toBe(false);
  });
});

describe('a copy', () => {
  it('has a new id, no online copy, no backup, today’s dates, the same pages', () => {
    const b = { ...published(squareBook().book, T0, T0 + DAY_MS), backup: { lastAt: iso(T0) } };
    const now = new Date(T0 + 5 * DAY_MS);
    const copy = copyOfBook(b, { id: ulid(7), now, title: 'Autre' });
    expect(copy).toMatchObject({ id: ulid(7), title: 'Autre', publish: null, backup: { lastAt: null } });
    expect(copy.createdAt).toBe(now.toISOString());
    expect(copy.pages).toBe(b.pages);
    expect(copyOfBook(b, { id: ulid(8), now }).title).toBe(b.title);
  });
  it('is named after the original, never twice the same', () => {
    expect(copyTitle('Pipo', [])).toBe('Pipo (copie)');
    expect(copyTitle('Pipo', ['Pipo (copie)'])).toBe('Pipo (copie 2)');
    expect(copyTitle('Pipo (copie)', ['Pipo (copie)'])).toBe('Pipo (copie 2)');
    const long = 'x'.repeat(120);
    expect(copyTitle(long, [])).toHaveLength(120);
    expect(copyTitle(long, []).endsWith(' (copie)')).toBe(true);
  });
});
