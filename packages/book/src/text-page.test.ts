// « Faire de cette page une page texte » (openspec add-book-app, « Calque texte riche et modèle « page texte » »):
// a page drawn on gets the main text a page made as a text page has, under its layers (all kept, the drawing over the
// text; a pinned background stays under it); a cover, a text page or a full page stay as they are; the drawing's step
// undone, the page is no text page, redone it is one again.
import { describe, expect, it } from 'vitest';
import { createBook } from './create.js';
import { MAX_PAGE_LAYERS, pageIssues } from './page-rules.js';
import { isTextPage, makeTextPage, withMainText } from './text-page.js';
import { withPicture } from './test-support.js';

const made = () => {
  const { book, pages } = createBook({ title: 'Pipo', author: 'Léa', shape: 'square', interiorPages: 4 });
  return { book, pages, drawn: withPicture(withPicture(pages[1], 'a'.repeat(64)), 'b'.repeat(64)) };
};

describe('making a page a « Page texte »', () => {
  it('its layers kept over the main text, as on a page made as a text page', () => {
    const { book, pages, drawn } = made();
    const r = makeTextPage(drawn, book.format, 1);
    if (!r.ok) throw new Error(r.reason);
    const { page } = r;
    expect(page.draw.layers.slice(1)).toEqual(drawn.draw.layers);
    const born = withMainText(pages[1], book.format, 1);
    const [main, model] = [page.draw.layers[0], born.draw.layers[0]];
    expect({ ...main, id: '', name: '' }).toEqual({ ...model, id: '', name: '' });
    expect(page.mainText).toBe(main.id);
    expect(page.important).toEqual([main.id]);
    expect(isTextPage(page)).toBe(true);
    expect(isTextPage(drawn)).toBe(false);
    expect(pageIssues(page, book)).toEqual([]);
  });

  it('a pinned background stays under the main text, the other layers over it', () => {
    const { book, drawn } = made();
    const [first, ...rest] = drawn.draw.layers;
    const pinned = { ...drawn, draw: { ...drawn.draw, layers: [{ ...first, pin: 'bottom' as const }, ...rest] } };
    const r = makeTextPage(pinned, book.format, 1);
    if (!r.ok) throw new Error(r.reason);
    const ids = r.page.draw.layers.map(l => l.id);
    expect(ids).toEqual([first.id, r.page.mainText, ...rest.map(l => l.id)]);
  });

  it('refused for a cover, a text page, a page without room for a layer', () => {
    const { book, pages, drawn } = made();
    expect(makeTextPage(pages[0], book.format, 0)).toEqual({ ok: false, reason: 'cover' });
    expect(makeTextPage(pages.at(-1)!, book.format, pages.length - 1)).toEqual({ ok: false, reason: 'cover' });
    const text = withMainText(drawn, book.format, 1);
    expect(makeTextPage(text, book.format, 1)).toEqual({ ok: false, reason: 'already' });
    let full = drawn;
    for (let i = full.draw.layers.length; i < MAX_PAGE_LAYERS; i++) full = withPicture(full, 'c'.repeat(64));
    expect(makeTextPage(full, book.format, 1)).toEqual({ ok: false, reason: 'full' });
  });

  it('the drawing’s step undone: no text page, and made one again with a new main text; redone: one again', () => {
    const { book, drawn } = made();
    const r = makeTextPage(drawn, book.format, 1);
    if (!r.ok) throw new Error(r.reason);
    const undone = { ...r.page, draw: drawn.draw };
    expect(isTextPage(undone)).toBe(false);
    expect(isTextPage({ ...undone, draw: r.page.draw })).toBe(true);
    const again = makeTextPage(undone, book.format, 1);
    if (!again.ok) throw new Error(again.reason);
    expect(again.page.mainText).not.toBe(r.page.mainText);
    expect(again.page.important).toEqual([again.page.mainText]);
    expect(pageIssues(again.page, book)).toEqual([]);
  });
});
