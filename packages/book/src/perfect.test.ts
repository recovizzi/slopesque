// « Dos carré collé » (R2B-02, R2B-01): the spine from the pages, plain under 5 mm and said why, its text kept 1.5 mm
// from its edges; its covers drawn as pages with their comfort score along the spine; its garde edge to edge; its
// manifest with a spine and no board; its project read back; what its outputs weigh.
import { describe, expect, it } from 'vitest';
import { spineDocument } from './cover/documents.js';
import { spineAlert, spineLayout, spineSizeMm, spineTextPages } from './cover/spine.js';
import { endpaperSizeMm } from './cover/endpapers.js';
import { fixtureManifest, perfectBook, softBook, squareBook } from './fixtures.js';
import {
  coverMarks,
  pageGeometry,
  PERFECT_HINGE_MM,
  perfectSpineMm,
  SPINE_TEXT_MARGIN_MM,
  SPINE_TEXT_MIN_MM,
} from './geometry.js';
import { manifestIssues } from './manifest-rules.js';
import { pageMarks } from './marks.js';
import { outputWeights } from './render/estimate.js';
import { manifest } from './test-support.js';
import { px } from './units.js';

const BLUE = '#2a6fdbff';
const MM_PER_PT = 25.4 / 72;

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

describe('a perfect bound cover', () => {
  const { book, pages } = perfectBook(40);
  it('is drawn as a page, its comfort score along the spine in place of the gutter', () => {
    const front = coverMarks(book.format, book, 'cover-front');
    const g = pageGeometry(book.format, 'left');
    expect(front.surface).toEqual(g.surface);
    expect(front.hinge).toEqual({ x: g.trim.x, y: g.trim.y, w: PERFECT_HINGE_MM, h: g.trim.h });
    const back = coverMarks(book.format, book, 'cover-back');
    expect(back.hinge!.x + back.hinge!.w).toBeCloseTo(back.face.x + back.face.w, 9);
    const zones = pageMarks(book, 0).zones.map(z => z.kind);
    expect(zones).toContain('hinge');
    expect(zones).not.toContain('gutter');
    expect(pageMarks(softBook().book, 0).zones.map(z => z.kind)).toContain('gutter');
    expect(pageMarks(book, 1).zones.map(z => z.kind)).toContain('gutter');
    expect(pages[0].draw.canvas.width).toBe(pages[1].draw.canvas.width);
  });
  it('has its garde edge to edge, as a stapled one', () => {
    expect(endpaperSizeMm(book)).toEqual(endpaperSizeMm(softBook().book));
  });
});

describe('a perfect bound manifest', () => {
  const t = manifest().textures;
  const textures = { ...t, pages: Array.from({ length: 6 }, () => t.pages[0]) };
  it('has a spine and no board', () => {
    const m = fixtureManifest(textures, null, 'perfectbound');
    expect(m.binding).toEqual({ kind: 'perfectbound', finish: 'paper' });
    expect(m.cover).toBeNull();
    expect(m.textures.spine).not.toBeNull();
    expect(manifestIssues(m)).toEqual([]);
  });
  it('refuses a board, or no spine', () => {
    const m = fixtureManifest(textures, null, 'perfectbound');
    const ours = (issues: string[]) => issues.filter(i => /^(cover|textures\.spine) /.test(i));
    expect(ours(manifestIssues({ ...m, cover: squareBook().book.cover }))).toEqual([
      'cover : une couverture souple n’a pas de carton',
    ]);
    expect(ours(manifestIssues({ ...m, textures: { ...m.textures, spine: null } }))).toEqual([
      'textures.spine : manquant pour un livre avec un dos',
    ]);
  });
});

describe('a perfect bound book’s outputs', () => {
  it('weigh its spine and its gardes in the printer’s cover', () => {
    const perfect = outputWeights(perfectBook(40).book, { readerBytes: 0 });
    const stapled = outputWeights(
      { ...perfectBook(40).book, binding: { kind: 'softcover', finish: 'paper' } },
      {
        readerBytes: 0,
      },
    );
    expect(perfect.pdfCover).toBeGreaterThan(stapled.pdfCover);
    expect(perfect.publish).toBeGreaterThan(stapled.publish);
    expect(perfect.pdfPrint).toBe(stapled.pdfPrint);
  });
});
