// The print check of a soft book (F-065b, F-097, F-097b): its lines — interior pages a multiple of four, with the
// pages missing and their fix; too thick to staple —, none for a hard book; its covers checked as pages, without the
// hinge rule (d).
import { describe, expect, it } from 'vitest';
import { fillSheets, SADDLE_MAX_PAGES } from '../binding.js';
import { createBook } from '../create.js';
import { softBook, squareBook } from '../fixtures.js';
import { insertBlank } from '../structure.js';
import { PX_PER_MM } from '../units.js';
import { bookAlerts, fillLabel } from './book.js';
import { printCheck } from './check.js';
import { rect, withLayers } from './test-support.js';

const SOFT = { kind: 'softcover', finish: 'print' } as const;
const soft = (interiorPages: number) =>
  createBook({ title: 'Le petit journal', author: 'Léa', shape: 'square', interiorPages, binding: SOFT }).book;

describe('bookAlerts', () => {
  it('says nothing of a soft book whose sheets are full, nor of any hard book', () => {
    expect(bookAlerts(soft(4))).toEqual([]);
    expect(bookAlerts(soft(SADDLE_MAX_PAGES))).toEqual([]);
    const hard = squareBook().book;
    expect(bookAlerts(insertBlank(hard, 1).book)).toEqual([]);
    expect(bookAlerts(createBook({ title: 'Gros', author: 'Léa', shape: 'square', interiorPages: 70 }).book)).toEqual(
      [],
    );
  });

  it('counts the interior pages a soft book lacks to fill its sheets, and its fix adds them', () => {
    const six = soft(6);
    expect(bookAlerts(six)).toEqual([
      {
        rule: 'sheets',
        message: 'Un livre non relié est agrafé par feuilles de 4 pages : il manque 2 pages intérieures.',
        fill: 2,
      },
    ]);
    expect(fillLabel(2)).toBe('Ajouter 2 pages');
    expect(fillLabel(1)).toBe('Ajouter 1 page');
    expect(bookAlerts(fillSheets(six).book)).toEqual([]);
  });

  it('says a soft book past 64 interior pages is too thick to staple, with no fix', () => {
    expect(bookAlerts(soft(SADDLE_MAX_PAGES + 4))).toEqual([
      {
        rule: 'thick',
        message:
          'Plus de 64 pages intérieures : un livre agrafé aussi épais s’imprime mal ; un imprimeur te proposera un dos carré collé.',
        fill: 0,
      },
    ]);
    expect(bookAlerts(soft(SADDLE_MAX_PAGES + 2)).map(a => a.rule)).toEqual(['sheets', 'thick']);
  });
});

describe('a soft cover’s print check', () => {
  const { book, pages } = softBook();
  const hard = squareBook();
  it('has no hinge: an element against the fold is not flagged, as it is on a hard cover', () => {
    const front = pages[0];
    // 4 mm from the drawing's left edge: in a hard front cover's hinge (its board's first 8 mm), by a soft one's fold
    const hinge = (p: typeof front, b: typeof book) =>
      printCheck(withLayers(p, rect(p, 4, 100, 20, 20)), b).filter(a => a.rule === 'hinge');
    expect(hinge(front, book)).toEqual([]);
    expect(hinge(hard.pages[0], hard.book)).toHaveLength(1);
    const back = pages[pages.length - 1];
    const w = back.draw.canvas.width / PX_PER_MM;
    expect(printCheck(withLayers(back, rect(back, w - 24, 100, 20, 20)), book).filter(a => a.rule === 'hinge')).toEqual(
      [],
    );
  });
  it('checks it as a page: the safety zone and the bleed on its free edges', () => {
    const front = pages[0];
    // a band marked important against the top cut: past the safety zone, short of the bleed
    const short = rect(front, 50, 3, 20, 20);
    const rules = printCheck({ ...withLayers(front, short), important: [short.id] }, book).map(a => a.rule);
    expect(rules).toEqual(['safe', 'bleed']);
  });
});
