// The print zones of a page: where its bleed lies and whether it has a hinge.
import { describe, expect, it } from 'vitest';
import { stapledBook, squareBook } from '../fixtures.js';
import { printZones } from './zones.js';

describe('the print zones of a soft book’s covers', () => {
  it('are a page’s: bleed on its three free edges, no hinge', () => {
    const { book, pages } = stapledBook();
    const hard = squareBook();
    const last = book.pages.length - 1;
    const z = printZones(pages[0], book);
    expect(z.hinge).toBeNull();
    expect(z.bleedSides).toEqual(['top', 'bottom', 'right']);
    expect(printZones(pages[last], book).bleedSides).toEqual(['top', 'bottom', 'left']);
    expect(printZones(hard.pages[0], hard.book).hinge).not.toBeNull();
  });
});
