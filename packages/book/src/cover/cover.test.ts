// The spine and the endpapers (spec F-062…F-064, F-069b): the spine's width and its line, its text auto
// or chosen — the author dropped, then smaller, then cut —, its colour, the alert under 6 mm; the endpapers' colours;
// their small drawings.
import { layerBounds } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { createBook } from '../create.js';
import { perfectBook, stapledBook, squareBook } from '../fixtures.js';
import { perfectSpineMm, SPINE_TEXT_MARGIN_MM, SPINE_TEXT_MIN_MM } from '../geometry.js';
import { endpaperRenderSpec } from '../render/targets.js';
import type { Book } from '../schema/book.js';
import { book } from '../test-support.js';
import { px } from '../units.js';
import { DARK_INK, inkOn, LIGHT_INK, lighten, PAPER, solidOf } from './colour.js';
import { ENDPAPER_PICTURE_ID, endpaperDocument, endpaperSizePx, SPINE_TEXT_ID, spineDocument } from './documents.js';
import { endpaperFaceMm, endpaperLook, endpaperSizeMm } from './endpapers.js';
import { sheetsOf, SPINE_MIN_PT, spineAlert, spineLayout, spineSizeMm, spineTextPages } from './spine.js';
import { MM_PER_PT } from '../units.js';

const BLUE = '#2a6fdbff';
const withPages = (n: number): Book =>
  createBook({ title: 'Pipo', author: 'Léa', shape: 'square', interiorPages: n }).book;

describe('the covers’ colours', () => {
  it('reads `#rrggbb` and `#rrggbbaa`; transparent or none is paper', () => {
    expect(solidOf('#2A6FDB')).toBe('#2a6fdb');
    expect(solidOf(BLUE)).toBe('#2a6fdb');
    expect(solidOf('#2a6fdb00')).toBe(PAPER);
    expect(solidOf(null)).toBe(PAPER);
    expect(solidOf('bleu')).toBe(PAPER);
  });
  it('lightens towards white', () => {
    expect(lighten('#000000', 0.5)).toBe('#808080');
    expect(lighten('#2a6fdb', 0)).toBe('#2a6fdb');
    expect(lighten('#2a6fdb', 1)).toBe('#ffffff');
    expect(lighten('#ffffff', 0.6)).toBe('#ffffff');
  });
  it('writes in the ink that reads best', () => {
    expect(inkOn('#1f2a6b')).toBe(LIGHT_INK);
    expect(inkOn('#ffe9a8')).toBe(DARK_INK);
    expect(inkOn(PAPER)).toBe(DARK_INK);
  });
});

describe('the spine', () => {
  it('is « 7 mm pour 14 pages », « Titre · Auteur » in the cover’s colour', () => {
    const s = spineLayout(withPages(14), BLUE);
    expect(s.widthMm).toBeCloseTo(7, 9);
    expect(s.label).toBe('7 mm pour 14 pages');
    expect(s).toMatchObject({ text: 'Pipo · Léa', reduced: false, truncated: false, thin: false });
    expect(s).toMatchObject({ color: '#2a6fdb', ink: LIGHT_INK, colorFrom: 'cover' });
    expect(s.heightMm).toBeCloseTo(216 + 7, 9);
    expect(s.font).toEqual({ kind: 'builtin', key: 'patrick' });
    expect(spineAlert(s)).toBeNull();
  });

  it('grows with the sheets', () => {
    expect(spineLayout(withPages(200), BLUE).label).toBe('17,5 mm pour 200 pages');
    expect(sheetsOf(withPages(14))).toBe(7);
    expect(spineSizeMm(withPages(200)).w).toBeCloseTo(17.5, 9);
  });

  it('a long title drops the author, then gets smaller, then is cut with « … »', () => {
    const b = withPages(12);
    const long = (title: string) => spineLayout({ ...b, title }, BLUE);
    const fits = long('Pipo le petit nuage qui voulait voir la mer et les mouettes du port, très loin');
    expect(fits.text).toBe('Pipo le petit nuage qui voulait voir la mer et les mouettes du port, très loin · Léa');
    const t120 = 'Pipo '.repeat(24).trim();
    const smaller = long(t120);
    expect(smaller).toMatchObject({ text: t120, reduced: true, truncated: false });
    expect(smaller.sizePt).toBeLessThan(spineLayout(b, BLUE).sizePt);
    const cut = spineLayout({ ...b, title: 'Pipo '.repeat(60).trim() }, BLUE);
    expect(cut).toMatchObject({ reduced: true, truncated: true, sizePt: SPINE_MIN_PT });
    expect(cut.text.endsWith('…')).toBe(true);
    expect(cut.text.length).toBeLessThan(cut.wanted.length);
  });

  it('a book without author writes its title only', () => {
    expect(spineLayout({ ...withPages(4), author: '  ' }, null).text).toBe('Pipo');
  });

  it('writes the text and the colour chosen; no colour chosen: the cover’s', () => {
    const b = withPages(12);
    const mine = spineLayout({ ...b, spine: { mode: 'custom', text: ' Mon livre ', color: '#FFE9A8' } }, BLUE);
    expect(mine).toMatchObject({ text: 'Mon livre', color: '#ffe9a8', ink: DARK_INK, colorFrom: 'chosen' });
    const cover = spineLayout({ ...b, spine: { mode: 'custom', text: 'Mon livre', color: null } }, BLUE);
    expect(cover).toMatchObject({ color: '#2a6fdb', colorFrom: 'cover' });
    expect(spineLayout({ ...b, spine: { mode: 'custom', text: '', color: null } }, BLUE).text).toBe('');
  });

  it('under 6 mm: the title smaller then cut, and an alert says it', () => {
    const b = { ...withPages(4), cover: { ...book().cover, boardMm: 1 }, title: 'Pipo '.repeat(60).trim() };
    const s = spineLayout(b, BLUE);
    expect(s.widthMm).toBeCloseTo(4, 9);
    expect(s).toMatchObject({ thin: true, reduced: true, truncated: true });
    expect(spineAlert(s)).toBe('Tranche de 4 mm : trop fine pour un titre bien lisible, il est coupé.');
    expect(spineAlert(spineLayout({ ...b, title: 'Pipo' }, BLUE))).toBe(
      'Tranche de 4 mm : trop fine pour un titre bien lisible.',
    );
  });
});

describe('the endpapers', () => {
  const b = book();
  it('auto: the cover’s background lightened; a colour; a picture over the auto colour', () => {
    expect(endpaperLook(b, BLUE)).toEqual({ mode: 'auto', color: lighten('#2a6fdb', 0.6), assetId: null });
    expect(endpaperLook({ endpapers: { mode: 'color', color: '#C8E6C9' } }, BLUE)).toEqual({
      mode: 'color',
      color: '#c8e6c9',
      assetId: null,
    });
    const id = 'c'.repeat(64);
    expect(endpaperLook({ endpapers: { mode: 'image', assetId: id } }, null)).toEqual({
      mode: 'image',
      color: PAPER,
      assetId: id,
    });
  });
  it('leave 3 mm of the wrap on the board’s free edges', () => {
    expect(endpaperSizeMm(b)).toEqual({ w: 216 + 0.5, h: 216 + 1 });
  });
});

describe('the small drawings', () => {
  it('the spine: its size, its colour, its text turned a quarter by the book’s language', () => {
    const d = spineDocument(withPages(14), BLUE);
    expect(d.canvas).toMatchObject({ format: 'fixed', width: Math.round(px(7)), height: Math.round(px(223)) });
    expect(d.canvas.background).toBe('#2a6fdbff');
    const [t] = d.layers;
    expect(t).toMatchObject({
      id: SPINE_TEXT_ID,
      kind: 'text',
      text: 'Pipo · Léa',
      font: 'patrick',
      fill: '#ffffffff',
    });
    // a French book's spine reads from the bottom up, an English one's from the top down
    expect(t.t.rotation).toBe(-90);
    expect(spineDocument({ ...withPages(14), language: 'en' }, BLUE).layers[0].t.rotation).toBe(90);
    const box = layerBounds(t);
    expect(box!.w).toBeLessThan(d.canvas.width);
    expect(box!.h).toBeLessThan(d.canvas.height);
    expect(spineDocument({ ...withPages(4), spine: { mode: 'custom', text: '', color: null } }, BLUE).layers).toEqual(
      [],
    );
  });
  it('the endpaper: its colour, and its picture covering it', () => {
    const plain = endpaperDocument(book(), BLUE);
    expect(plain.layers).toEqual([]);
    expect(plain.canvas.background).toBe(`${lighten('#2a6fdb', 0.6)}ff`);
    const id = 'c'.repeat(64);
    const pic = { mime: 'image/webp', w: 400, h: 300, bytes: 900 };
    const d = endpaperDocument({ ...book(), endpapers: { mode: 'image', assetId: id } }, BLUE, pic);
    expect(d.assets[id]).toEqual(pic);
    const [l] = d.layers;
    expect(l).toMatchObject({ id: ENDPAPER_PICTURE_ID, kind: 'image', asset: id, locked: true });
    const box = layerBounds(l)!;
    expect(box.x).toBeLessThanOrEqual(0.001);
    expect(box.y).toBeLessThanOrEqual(0.001);
    expect(box.x + box.w).toBeGreaterThanOrEqual(d.canvas.width - 0.001);
    expect(box.y + box.h).toBeGreaterThanOrEqual(d.canvas.height - 0.001);
    expect(endpaperDocument({ ...book(), endpapers: { mode: 'image', assetId: id } }, BLUE).layers).toEqual([]);
  });
});

describe('a perfect bound spine', () => {
  it('is as wide as its pages make it, as long as the page', () => {
    const { book } = perfectBook(80);
    expect(spineSizeMm(book)).toEqual({ w: perfectSpineMm(80), h: 216 });
    const s = spineLayout(book, BLUE);
    expect(s.label).toBe('5,4 mm pour 80 pages');
    expect(s).toMatchObject({ plain: false, thin: false, text: 'Le grand recueil · gente personne' });
    expect(s.sizePt * MM_PER_PT).toBeLessThanOrEqual(s.widthMm - 2 * SPINE_TEXT_MARGIN_MM + 1e-9);
    expect(spineAlert(s)).toBeNull();
  });

  it('stays plain under 5 mm, and says why: its width, the least one, the pages that give it', () => {
    const { book } = perfectBook(64);
    const s = spineLayout(book, BLUE);
    expect(s).toMatchObject({ plain: true, thin: false, text: '', color: '#2a6fdb' });
    expect(spineTextPages()).toBe(74);
    expect(spineAlert(s)).toBe('Dos trop fin pour du texte : 4,4 mm, il faut au moins 5 mm (≈ 74 pages).');
    expect(spineDocument(book, BLUE).layers).toEqual([]);
    const wide = perfectBook(spineTextPages()).book;
    expect(spineLayout(wide, BLUE).widthMm).toBeGreaterThanOrEqual(SPINE_TEXT_MIN_MM);
    expect(spineLayout(wide, BLUE).plain).toBe(false);
  });

  it('draws its text along it, the drawing its width × the page’s height', () => {
    const { book } = perfectBook(120);
    const d = spineDocument(book, BLUE);
    expect(d.canvas.width).toBe(Math.round(px(perfectSpineMm(120))));
    expect(d.canvas.height).toBe(Math.round(px(216)));
    expect(d.layers).toHaveLength(1);
  });
});

describe('the endpapers of a soft or perfect bound book', () => {
  it('are edge to edge: drawn as a page and its bleed, the finished page on screen, all of it printed', () => {
    const { book: soft } = stapledBook();
    const hard = squareBook().book;
    const b = soft.format.bleedMm;
    expect(endpaperSizeMm(soft)).toEqual({ w: soft.format.trimMm.w + 2 * b, h: soft.format.trimMm.h + 2 * b });
    expect(endpaperSizeMm(hard).w).toBeGreaterThan(hard.format.trimMm.w - 1);
    const screen = endpaperRenderSpec(soft, 'screen').box;
    expect(screen.x).toBe(Math.round(px(b)));
    expect(screen.w).toBe(Math.round(px(b + soft.format.trimMm.w)) - Math.round(px(b)));
    expect(endpaperRenderSpec(soft, 'print').box).toEqual({ x: 0, y: 0, ...endpaperSizePx(soft) });
    expect(endpaperRenderSpec(hard, 'screen').box).toEqual({ x: 0, y: 0, ...endpaperSizePx(hard) });
  });
  it('seen flat (the EPUB, the screen PDF): their face at the finished size, a hard cover’s centred', () => {
    const { book: soft } = stapledBook();
    const hard = squareBook().book;
    const trim = hard.format.trimMm;
    const all = endpaperSizeMm(hard);
    expect(endpaperFaceMm(hard)).toEqual({ x: (all.w - trim.w) / 2, y: (all.h - trim.h) / 2, ...trim });
    expect(endpaperFaceMm(soft)).toEqual({ x: soft.format.bleedMm, y: soft.format.bleedMm, ...trim });
    for (const target of ['epub', 'epub-large', 'pdf-screen'] as const) {
      const { box } = endpaperRenderSpec(hard, target);
      expect(box.x).toBe(Math.round(px(all.w - trim.w) / 2));
      expect(box.w).toBe(Math.round(px(trim.w)));
      expect(endpaperRenderSpec(soft, target).box).toEqual(endpaperRenderSpec(soft, 'screen').box);
    }
    expect(endpaperRenderSpec(hard, 'print').box).toEqual({ x: 0, y: 0, ...endpaperSizePx(hard) });
    expect(endpaperRenderSpec(hard, 'epub')).toMatchObject({ maxSide: 1600, type: 'image/jpeg', quality: 0.9 });
  });

  it('are a perfect bound book’s as a stapled one’s', () => {
    expect(endpaperSizeMm(perfectBook(40).book)).toEqual(endpaperSizeMm(stapledBook().book));
  });
});
