// A soft bound book everywhere the cover's geometry is read (F-068, F-069c, F-097, T-156, D-17): its covers are pages
// — their marks, their renders, their print zones —, no board, no hinge, no spine; its endpapers its covers' inner
// faces; its manifest without board nor spine, a version 1 manifest a hard book's.
import { describe, expect, it } from 'vitest';
import { endpaperSizeMm } from './cover/endpapers.js';
import { coverMarks, pageGeometry } from './geometry.js';
import { softBook, squareBook, fixtureManifest } from './fixtures.js';
import { manifestFiles, manifestIssues } from './manifest-rules.js';
import { pageMarks, trimBoxPx } from './marks.js';
import { printZones } from './print-check/zones.js';
import { endpaperSizePx } from './cover/documents.js';
import { BYTES_PER_PIXEL, outputWeights, pictureSize } from './render/estimate.js';
import { endpaperRenderSpec, pageRenderSpec, placeOf, printBoxMm } from './render/targets.js';
import { BookManifestSchema, MANIFEST_VERSION, upgradeManifest } from './schema/manifest.js';
import { manifest } from './test-support.js';
import { px } from './units.js';

const { book, pages } = softBook();
const hard = squareBook().book;
const roles = book.pages.map(p => p.role);
const last = book.pages.length - 1;

describe('a soft cover’s geometry', () => {
  it('is a page’s: the cut and its bleed, its binding on the spine side, no fold nor hinge', () => {
    const front = coverMarks(book.format, book, 'cover-front');
    const back = coverMarks(book.format, book, 'cover-back');
    const g = pageGeometry(book.format, 'left');
    expect(front).toEqual({ surface: g.surface, face: g.trim, safe: g.safe, fold: null, hinge: null });
    expect(back.safe).toEqual(pageGeometry(book.format, 'right').safe);
    expect(back.hinge).toBeNull();
  });
  it('shows a page’s marks: trim, safety zone, bleed, the binding’s shade; no wrap, fold nor hinge', () => {
    for (const [i, spine] of [
      [0, 'left'],
      [last, 'right'],
    ] as const) {
      const m = pageMarks(book, i);
      expect(new Set(m.lines.map(l => l.kind))).toEqual(new Set(['trim', 'safe']));
      expect(new Set(m.zones.map(z => z.kind))).toEqual(new Set(['bleed', 'gutter']));
      const gutter = m.zones.find(z => z.kind === 'gutter')!.rect;
      const trim = trimBoxPx(book, i);
      expect(spine === 'left' ? gutter.x : gutter.x + gutter.w).toBeCloseTo(
        spine === 'left' ? trim.x : trim.x + trim.w,
      );
    }
    expect(pageMarks(hard, 0).zones.some(z => z.kind === 'hinge')).toBe(true);
  });
  it('is rendered like a page: the cut on screen and in the thumbnail, the bleed but the spine’s side to print', () => {
    const front = (t: Parameters<typeof pageRenderSpec>[3]) => pageRenderSpec(book.format, book, placeOf(roles, 0), t);
    const interior = (t: Parameters<typeof pageRenderSpec>[3]) =>
      pageRenderSpec(book.format, book, placeOf(roles, 1), t);
    for (const t of ['screen', 'screen-low', 'thumb', 'epub', 'pdf-screen'] as const)
      expect(front(t).box).toEqual(interior(t).box);
    const print = front('print').box;
    expect(print.w).toBe(Math.round((printBoxMm(book.format, 'left').w * 300) / 25.4));
    expect(pageRenderSpec(book.format, book, placeOf(roles, last), 'print').box.x).toBe(0);
  });
  it('is checked like a page: bleed on its three free edges, no hinge', () => {
    const z = printZones(pages[0], book);
    expect(z.hinge).toBeNull();
    expect(z.bleedSides).toEqual(['top', 'bottom', 'right']);
    expect(printZones(pages[last], book).bleedSides).toEqual(['top', 'bottom', 'left']);
    expect(printZones(squareBook().pages[0], hard).hinge).not.toBeNull();
  });
  it('has its garde edge to edge: drawn as a page and its bleed, the finished page on screen, all of it printed', () => {
    const b = book.format.bleedMm;
    expect(endpaperSizeMm(book)).toEqual({ w: book.format.trimMm.w + 2 * b, h: book.format.trimMm.h + 2 * b });
    expect(endpaperSizeMm(hard).w).toBeGreaterThan(hard.format.trimMm.w - 1);
    const screen = endpaperRenderSpec(book, 'screen').box;
    expect(screen.x).toBe(Math.round(px(b)));
    expect(screen.w).toBe(Math.round(px(b + book.format.trimMm.w)) - Math.round(px(b)));
    expect(endpaperRenderSpec(book, 'print').box).toEqual({ x: 0, y: 0, ...endpaperSizePx(book) });
    expect(endpaperRenderSpec(hard, 'screen').box).toEqual({ x: 0, y: 0, ...endpaperSizePx(hard) });
  });
  it('weighs no spine; its printer’s cover the covers (no wrap) and their inner faces', () => {
    const soft = outputWeights(book, { readerBytes: 0 });
    const was = outputWeights(hard, { readerBytes: 0 });
    const print = (i: number) => pictureSize(pageRenderSpec(book.format, book, placeOf(roles, i), 'print'));
    const inside = endpaperSizePx(book);
    const pixels = [print(0), print(last), inside, inside].reduce((n, s) => n + s.w * s.h, 0);
    expect(Math.abs(soft.pdfCover - pixels * BYTES_PER_PIXEL.print)).toBeLessThan(3);
    expect(soft.pdfPrint).toBe(was.pdfPrint);
  });
});

describe('the manifest’s binding (D-17)', () => {
  const textures = manifest().textures;
  it('is version 2: a soft book’s without board nor spine, coherent', () => {
    const m = fixtureManifest(
      { ...textures, pages: Array.from({ length: 6 }, () => textures.pages[0]) },
      null,
      'softcover',
    );
    expect(MANIFEST_VERSION).toBe(2);
    expect(BookManifestSchema.parse(m)).toEqual(m);
    expect(m.cover).toBeNull();
    expect(m.textures.spine).toBeNull();
    expect(manifestIssues(m)).toEqual([]);
    expect(manifestFiles(m).some(f => f.where.startsWith('textures.spine'))).toBe(false);
  });
  it('refuses a soft book with a board or a spine, a hard one without', () => {
    const soft = { ...manifest(), binding: { kind: 'softcover', finish: 'paper' } } as const;
    const ours = (issues: string[]) => issues.filter(i => /^(cover|textures\.spine) /.test(i));
    expect(ours(manifestIssues(soft))).toEqual([
      'textures.spine : un livre agrafé n’a pas de dos',
      'cover : une couverture souple n’a pas de carton',
    ]);
    const bare = { ...manifest(), cover: null, textures: { ...textures, spine: null } };
    expect(ours(manifestIssues(bare)).map(i => i.split(' ')[0])).toEqual(['textures.spine', 'cover']);
  });
  it('reads a version 1 manifest as a hard book’s', () => {
    const { binding: _, ...v1 } = { ...manifest(), manifestVersion: 1 };
    const up = upgradeManifest(v1);
    expect(BookManifestSchema.parse(up)).toEqual(manifest());
    expect(upgradeManifest(manifest())).toEqual(manifest());
    expect(upgradeManifest(null)).toBeNull();
  });
});
