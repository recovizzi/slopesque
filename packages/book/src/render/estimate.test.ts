import { describe, expect, it } from 'vitest';
import { endpaperSizePx, spineSizePx } from '../cover/documents.js';
import { perfectBook, stapledBook, squareBook } from '../fixtures.js';
import { book, sound } from '../test-support.js';
import {
  BASE64_GROWTH,
  BYTES_PER_PIXEL,
  outputWeights,
  pictureSize,
  soundsWeight,
  texturesWeight,
} from './estimate.js';
import { placeOf } from '../geometry.js';
import { endpaperRenderSpec, pageRenderSpec } from './targets.js';

describe('pictureSize', () => {
  it('scales the box to its long side, never past 1:1', () => {
    expect(pictureSize({ box: { x: 0, y: 0, w: 4000, h: 2000 }, maxSide: 2048 })).toEqual({ w: 2048, h: 1024 });
    expect(pictureSize({ box: { x: 0, y: 0, w: 300, h: 100 }, maxSide: 2048 })).toEqual({ w: 300, h: 100 });
    expect(pictureSize({ box: { x: 0, y: 0, w: 2551, h: 2587 }, maxSide: null })).toEqual({ w: 2551, h: 2587 });
  });
});

describe('outputWeights (F-137, F-143, T-173)', () => {
  it('weighs a 24-page book about as the spec says: a few MB, more in the single file', () => {
    const b = book();
    const w = outputWeights(b, { readerBytes: 200_000 });
    expect(w.publish).toBe(texturesWeight(b));
    expect(w.html).toBe(Math.round(w.publish * BASE64_GROWTH) + 200_000);
    expect(w.site).toBe(w.publish + 200_000);
    for (const x of Object.values(w)) expect(x).toBeGreaterThan(100_000);
    expect(w.pdfPrint).toBeGreaterThan(w.pdfScreen);
  });

  it('weighs the printer’s cover: its two covers’ whole surfaces and the spine, at 300 dpi (F-193)', () => {
    const b = book();
    const w = outputWeights(b, { readerBytes: 0 });
    const coverPx = pictureSize(pageRenderSpec(b.format, b, { role: 'cover-front' }, 'print'));
    const spinePx = spineSizePx(b);
    const bytes = (2 * coverPx.w * coverPx.h + spinePx.w * spinePx.h) * BYTES_PER_PIXEL.print;
    expect(Math.abs(w.pdfCover - bytes)).toBeLessThan(3);
  });

  it('weighs more in HD', () => {
    const b = book();
    expect(texturesWeight(b, 'hd')).toBeGreaterThan(texturesWeight(b, 'standard'));
    expect(outputWeights(b, { readerBytes: 0, quality: 'hd' }).html).toBeGreaterThan(
      outputWeights(b, { readerBytes: 0 }).html,
    );
  });

  it('counts each sound file once, in every output that carries sounds', () => {
    const b = book();
    const forest = { ...sound('ambiance'), assetId: 'a'.repeat(64), bytes: 1_000_000 };
    const again = { ...sound('ambiance'), assetId: 'a'.repeat(64), bytes: 1_000_000 };
    const gull = { ...sound('effect'), assetId: 'b'.repeat(64), bytes: 50_000 };
    const loud = { ...b, sound: { ...b.sound, sounds: [forest, again, gull] } };
    expect(soundsWeight(loud)).toBe(1_050_000);
    const quiet = outputWeights(b, { readerBytes: 0 }),
      heard = outputWeights(loud, { readerBytes: 0 });
    expect(heard.publish - quiet.publish).toBe(1_050_000);
    expect(heard.epub - quiet.epub).toBe(1_050_000);
    expect(heard.pdfScreen).toBe(quiet.pdfScreen);
  });
});

describe('outputWeights of the EPUB', () => {
  it('weighs its pages and its endpapers’ one picture, at the finished size', () => {
    for (const b of [squareBook().book, stapledBook().book]) {
      const roles = b.pages.map(p => p.role);
      const pages = roles.map((_, i) => pictureSize(pageRenderSpec(b.format, b, placeOf(roles, i), 'epub')));
      const endpaper = pictureSize(endpaperRenderSpec(b, 'epub'));
      expect(endpaper).toEqual(pages[1]);
      const pixels = [...pages, endpaper].reduce((n, s) => n + s.w * s.h, 0);
      expect(Math.abs(outputWeights(b, { readerBytes: 0 }).epub - pixels * BYTES_PER_PIXEL.epub)).toBeLessThan(10);
    }
  });
});

describe('outputWeights of a soft book', () => {
  it('weighs no spine; its printer’s cover the covers (no wrap) and their inner faces', () => {
    const { book: soft } = stapledBook();
    const hard = squareBook().book;
    const roles = soft.pages.map(p => p.role);
    const last = soft.pages.length - 1;
    const weights = outputWeights(soft, { readerBytes: 0 });
    const was = outputWeights(hard, { readerBytes: 0 });
    const print = (i: number) => pictureSize(pageRenderSpec(soft.format, soft, placeOf(roles, i), 'print'));
    const inside = endpaperSizePx(soft);
    const pixels = [print(0), print(last), inside, inside].reduce((n, s) => n + s.w * s.h, 0);
    expect(Math.abs(weights.pdfCover - pixels * BYTES_PER_PIXEL.print)).toBeLessThan(3);
    expect(weights.pdfPrint).toBe(was.pdfPrint);
  });
});

describe('outputWeights of a perfect bound book', () => {
  it('weigh its spine and its endpapers in the printer’s cover', () => {
    const perfect = outputWeights(perfectBook(40).book, { readerBytes: 0 });
    const stapled = outputWeights(
      { ...perfectBook(40).book, binding: { kind: 'stapled', finish: 'paper' } },
      {
        readerBytes: 0,
      },
    );
    expect(perfect.pdfCover).toBeGreaterThan(stapled.pdfCover);
    expect(perfect.publish).toBeGreaterThan(stapled.publish);
    expect(perfect.pdfPrint).toBe(stapled.pdfPrint);
  });
});
