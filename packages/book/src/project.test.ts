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
  remindedBook,
  publishStateOf,
  type CareFields,
} from './project.js';
import type { Book } from './schema/book.js';
import { ulid } from './test-support.js';

const T0 = Date.parse('2026-12-14T10:00:00.000Z');
const iso = (t: number) => new Date(t).toISOString();
/** What the reminders read of a book. */
const careOf = (b: Book): CareFields => ({
  backupAt: b.backup.lastAt,
  createdAt: b.createdAt,
  updatedAt: b.updatedAt,
  publish: { at: b.publish?.lastAt ?? null, expiresAt: b.publish?.expiresAt ?? null },
});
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
    const meta = (expires: number) => careOf(published(squareBook().book, T0, expires));
    expect(expiringSoon(meta(T0 + 4 * DAY_MS), T0)).toBe(false);
    expect(expiringSoon(meta(T0 + 3 * DAY_MS), T0)).toBe(true);
    expect(expiringSoon(meta(T0 + DAY_MS), T0 + 2 * DAY_MS)).toBe(false);
    expect(needsCare(meta(T0 + 2 * DAY_MS), T0)).toBe(true);
    expect(needsCare(careOf(squareBook().book), T0)).toBe(false);
  });
});

describe('the book the reminder names', () => {
  const one = (id: string, o: { backupAt?: string | null; createdAt?: number; updatedAt?: number }) => ({
    id,
    backupAt: o.backupAt ?? null,
    createdAt: iso(o.createdAt ?? T0),
    updatedAt: iso(o.updatedAt ?? o.createdAt ?? T0),
  });
  it('is the one not backed up for the longest, and none when nothing is due', () => {
    const now = T0 + 60 * DAY_MS;
    const books = [
      one('recent', { createdAt: T0 + 20 * DAY_MS }),
      one('old', { createdAt: T0 }),
      one('saved', { backupAt: iso(T0 - DAY_MS), createdAt: T0 - 2 * DAY_MS, updatedAt: T0 - DAY_MS }),
      one('older', { backupAt: iso(T0 - 5 * DAY_MS), createdAt: T0 - 9 * DAY_MS, updatedAt: T0 }),
    ];
    expect(remindedBook(books, now)?.id).toBe('older');
    expect(remindedBook(books.slice(0, 1), T0 + 30 * DAY_MS)).toBeNull();
    expect(remindedBook([], now)).toBeNull();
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
