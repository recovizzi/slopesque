// The print check of a soft book (F-065b, F-097, F-097b, R2B-02): its lines — a stapled book's interior pages a
// multiple of four, with the pages missing and their fix; too thick to staple, « Dos carré collé » its fix; a perfect
// bound book too thin, stapled its fix —, none for a hard book; a stapled cover checked as a page, without the hinge
// rule (d); a perfect bound one with its comfort score as its hinge.
import { describe, expect, it } from 'vitest';
import { fillSheets, SADDLE_MAX_PAGES } from '../binding.js';
import { createBook } from '../create.js';
import { perfectBook, softBook, squareBook } from '../fixtures.js';
import { PERFECT_HINGE_MM, PERFECT_MIN_PAGES } from '../geometry.js';
import { insertBlank } from '../structure.js';
import { PX_PER_MM } from '../units.js';
import { bookAlerts, fillLabel, rebindLabel } from './book.js';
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
        key: 'sheets:6',
        checked: false,
        rule: 'sheets',
        message:
          'Pour l’imprimer, un livre agrafé se plie par feuilles de 4 pages : il manque 2 pages intérieures (sinon, l’imprimeur ajoute des pages blanches).',
        fill: 2,
        rebind: null,
      },
    ]);
    expect(fillLabel(2)).toBe('Ajouter 2 pages');
    expect(fillLabel(1)).toBe('Ajouter 1 page');
    expect(bookAlerts(fillSheets(six).book)).toEqual([]);
  });

  it('says a stapled book past 64 interior pages is too thick, « Dos carré collé » its fix (its finish kept)', () => {
    expect(bookAlerts(soft(SADDLE_MAX_PAGES + 4))).toEqual([
      {
        key: 'thick:68',
        checked: false,
        rule: 'thick',
        message:
          'Plus de 64 pages intérieures : un livre agrafé aussi épais s’imprime mal ; choisis plutôt « Dos carré collé ».',
        fill: 0,
        rebind: { kind: 'perfectbound', finish: 'print' },
      },
    ]);
    expect(rebindLabel({ kind: 'perfectbound', finish: 'print' })).toBe('Passer en dos carré collé');
    expect(bookAlerts(soft(SADDLE_MAX_PAGES + 2)).map(a => a.rule)).toEqual(['sheets', 'thick']);
  });

  it('says a perfect bound book under 32 interior pages is too thin to glue, stapled its fix; never the × 4', () => {
    const perfect = (n: number) => perfectBook(n).book;
    expect(bookAlerts(perfect(PERFECT_MIN_PAGES - 2))).toEqual([
      {
        key: 'thin:30',
        checked: false,
        rule: 'thin',
        message:
          'Moins de 32 pages intérieures : un dos carré collé aussi fin tient mal ; un livre agrafé lui convient mieux.',
        fill: 0,
        rebind: { kind: 'softcover', finish: 'paper' },
      },
    ]);
    expect(rebindLabel({ kind: 'softcover', finish: 'paper' })).toBe('Passer en non relié (agrafé)');
    expect(bookAlerts(perfect(PERFECT_MIN_PAGES))).toEqual([]);
    expect(bookAlerts(perfect(SADDLE_MAX_PAGES + 6))).toEqual([]);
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

describe('a perfect bound cover’s print check', () => {
  const { book, pages } = perfectBook(40);
  it('flags an element in its comfort score along the spine, as a hard cover’s hinge', () => {
    const front = pages[0];
    const b = book.format.bleedMm;
    const inScore = (p: typeof front, x: number) =>
      printCheck(withLayers(p, rect(p, x, 100, 2, 20)), book).filter(a => a.rule === 'hinge');
    expect(inScore(front, b + 1)).toHaveLength(1);
    expect(inScore(front, b + PERFECT_HINGE_MM + 10)).toEqual([]);
    const back = pages[pages.length - 1];
    const w = back.draw.canvas.width / PX_PER_MM;
    expect(inScore(back, w - b - 3)).toHaveLength(1);
  });
});
