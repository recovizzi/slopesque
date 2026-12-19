// The streaming PDF writer read back by pdf-lib: pages and their exact sizes, the printer's boxes, the JPEGs passed
// through, the sRGB output intent, the writing as it goes.
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, type PDFPage } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { TRIM_MM, type Rect } from '../geometry.js';
import { jpegInfo } from './jpeg.js';
import { MARK_ROOM_MM, trimMarks } from './marks.js';
import { flatJpeg, INFO, keptWriter } from './pdf-test-support.js';
import { MM_PER_PT } from '../units.js';
import { pdfDate, PdfError, pdfNumber, pdfText, type PdfPage } from './writer.js';

/** Within a hundredth of a millimetre. */
const closeMm = (pt: number, mm: number) => expect(Math.abs(pt * MM_PER_PT - mm)).toBeLessThan(0.01);
const boxMm = (b: { x: number; y: number; width: number; height: number }) => ({
  x: b.x * MM_PER_PT,
  y: b.y * MM_PER_PT,
  w: b.width * MM_PER_PT,
  h: b.height * MM_PER_PT,
});
const contains = (a: Rect, b: Rect) =>
  a.x <= b.x + 1e-6 && a.y <= b.y + 1e-6 && a.x + a.w >= b.x + b.w - 1e-6 && a.y + a.h >= b.y + b.h - 1e-6;

/** A stream as written (its bytes untouched). */
function raw(o: unknown): PDFRawStream {
  if (!(o instanceof PDFRawStream)) throw new Error('not a stream');
  return o;
}
/** The XObjects of a page, by name. */
function images(page: PDFPage): PDFRawStream[] {
  const xo = page.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
  return xo ? xo.keys().map(k => raw(xo.lookup(k))) : [];
}
const num = (d: PDFDict, key: string) => d.lookup(PDFName.of(key), PDFNumber).asNumber();

const SQUARE = TRIM_MM.square;
const screenPage = (jpeg: Uint8Array): PdfPage => ({
  size: SQUARE,
  bleed: null,
  trim: null,
  images: [{ jpeg, box: { x: 0, y: 0, ...SQUARE } }],
  marks: [],
});

describe('the PDF writer', () => {
  it('writes a page a page of the book, at its finished size, its JPEG passed through', async () => {
    const jpeg = flatJpeg(16, 16);
    const k = keptWriter();
    for (let i = 0; i < 6; i++) k.writer.addPage(screenPage(jpeg));
    k.writer.end();
    const doc = await PDFDocument.load(k.bytes(), { updateMetadata: false });
    expect(doc.getPageCount()).toBe(6);
    for (const page of doc.getPages()) {
      closeMm(page.getWidth(), 216);
      closeMm(page.getHeight(), 216);
      expect(page.getWidth()).toBeCloseTo(612.28, 2);
      const [im] = images(page);
      expect(im.dict.lookup(PDFName.of('Filter'))).toBe(PDFName.of('DCTDecode'));
      const header = jpegInfo(jpeg)!;
      expect([num(im.dict, 'Width'), num(im.dict, 'Height')]).toEqual([header.width, header.height]);
      expect(Buffer.from(im.contents).equals(Buffer.from(jpeg))).toBe(true);
    }
    expect(doc.getTitle()).toBe(INFO.title);
    expect(doc.getAuthor()).toBe('Léa');
  });

  it('declares an sRGB output intent, colour as ICC-based RGB, never CMYK', async () => {
    const k = keptWriter();
    k.writer.addPage(screenPage(flatJpeg(16, 16)));
    k.writer.end();
    const doc = await PDFDocument.load(k.bytes());
    const intents = doc.catalog.lookup(PDFName.of('OutputIntents'), PDFArray);
    const intent = intents.lookup(0, PDFDict);
    const profile = raw(intent.lookup(PDFName.of('DestOutputProfile')));
    expect(num(profile.dict, 'N')).toBe(3);
    expect(Buffer.from(profile.contents.subarray(36, 40)).toString('latin1')).toBe('acsp');
    const [im] = images(doc.getPage(0));
    const space = im.dict.lookup(PDFName.of('ColorSpace'), PDFArray);
    expect(space.lookup(0)).toBe(PDFName.of('ICCBased'));
    expect(Buffer.from(k.bytes()).toString('latin1')).not.toMatch(/DeviceCMYK/);
  });

  it('gives a printer’s page its boxes: MediaBox ⊇ BleedBox ⊇ TrimBox, 3 mm of bleed, marks outside it', async () => {
    const bleed = 3,
      room = MARK_ROOM_MM;
    const trim = { x: room + bleed, y: room + bleed, ...SQUARE };
    const bleedBox = { x: room, y: room, w: SQUARE.w + 2 * bleed, h: SQUARE.h + 2 * bleed };
    const size = { w: bleedBox.w + 2 * room, h: bleedBox.h + 2 * room };
    const jpeg = flatJpeg(16, 16);
    const marks = trimMarks(trim, bleedBox);
    const k = keptWriter();
    k.writer.addPage({ size, bleed: bleedBox, trim, images: [{ jpeg, box: bleedBox }], marks });
    k.writer.end();
    const page = (await PDFDocument.load(k.bytes())).getPage(0);
    const [media, bl, tr] = [page.getMediaBox(), page.getBleedBox(), page.getTrimBox()].map(boxMm);
    expect(contains(media, bl) && contains(bl, tr)).toBe(true);
    closeMm(page.getTrimBox().width, 216);
    closeMm(page.getTrimBox().height, 216);
    for (const [a, b] of [
      [tr.x - bl.x, 3],
      [bl.x + bl.w - tr.x - tr.w, 3],
      [tr.y - bl.y, 3],
      [bl.y + bl.h - tr.y - tr.h, 3],
    ])
      expect(Math.abs(a - b)).toBeLessThan(0.01);
    const [im] = images(page);
    const header = jpegInfo(jpeg)!;
    expect([num(im.dict, 'Width'), num(im.dict, 'Height')]).toEqual([header.width, header.height]);
    expect(marks).toHaveLength(8);
    const outside = (x: number, y: number) =>
      x <= bleedBox.x || x >= bleedBox.x + bleedBox.w || y <= bleedBox.y || y >= bleedBox.y + bleedBox.h;
    for (const l of marks) {
      expect(outside(l.x1, l.y1) && outside(l.x2, l.y2)).toBe(true);
      for (const [x, y] of [
        [l.x1, l.y1],
        [l.x2, l.y2],
      ])
        expect(x >= 0 && y >= 0 && x <= size.w && y <= size.h).toBe(true);
    }
    expect(
      Buffer.from(k.bytes())
        .toString('latin1')
        .match(/ l S\n/g),
    ).toHaveLength(8);
  });

  it('puts two pages side by side on one page (spreads)', async () => {
    const half = flatJpeg(40, 40);
    const k = keptWriter();
    const box = (x: number) => ({ x, y: 0, ...SQUARE });
    k.writer.addPage({
      size: { w: 2 * SQUARE.w, h: SQUARE.h },
      bleed: null,
      trim: null,
      images: [
        { jpeg: half, box: box(0) },
        { jpeg: half, box: box(SQUARE.w) },
      ],
      marks: [],
    });
    k.writer.end();
    const page = (await PDFDocument.load(k.bytes())).getPage(0);
    expect(images(page)).toHaveLength(2);
    closeMm(page.getWidth(), 432);
    expect(Buffer.from(k.bytes()).toString('latin1')).toContain(`q 612.2835 0 0 612.2835 612.2835 0 cm /Im1 Do Q`);
  });

  it('fills a flat sRGB colour under the pictures, in the profile’s colour space (a cover’s spine)', async () => {
    const k = keptWriter();
    const page = screenPage(flatJpeg(8, 8));
    k.writer.addPage({ ...page, fills: [{ box: { x: 10, y: 20, w: 5, h: 30 }, color: '#3366CC' }] });
    k.writer.addPage(page);
    k.writer.end();
    const text = Buffer.from(k.bytes()).toString('latin1');
    const fill = text.indexOf('/CS0 cs 0.2 0.4 0.8 sc 28.3465 470.5512 14.1732 85.0394 re f');
    expect(fill).toBeGreaterThan(0);
    expect(fill).toBeLessThan(text.indexOf('/Im0 Do'));
    expect(text.match(/\/ColorSpace << \/CS0 \[\/ICCBased 5 0 R\] >>/g)).toHaveLength(1);
    expect((await PDFDocument.load(k.bytes())).getPageCount()).toBe(2);
  });

  it('clips a picture to its clip: only that part printed (a soft cover’s endpaper cut at the fold)', async () => {
    const k = keptWriter();
    const page = screenPage(flatJpeg(8, 8));
    const clip = { x: 0, y: 0, w: 100, h: 216 };
    k.writer.addPage({ ...page, images: [{ ...page.images[0], clip }] });
    k.writer.end();
    const text = Buffer.from(k.bytes()).toString('latin1');
    expect(text).toContain('q 0 0 283.4646 612.2835 re W n 612.2835 0 0 612.2835 0 0 cm /Im0 Do Q');
    expect((await PDFDocument.load(k.bytes())).getPageCount()).toBe(1);
    const bad = { ...page, images: [{ ...page.images[0], clip: { ...clip, w: 0 } }] };
    expect(() => keptWriter().writer.addPage(bad)).toThrow(/images\[0\]: a clip/);
  });

  // its own timeout: pdf-lib reads 48 pages back in 1 to 2 s, past the default 5 s when other suites load the machine
  it('writes as it goes: each page’s JPEG handed on as it is, the file whole at the end', async () => {
    const k = keptWriter();
    const jpegs = Array.from({ length: 48 }, (_, i) => flatJpeg(8, 8, [i * 5, 100, 200]));
    let before = k.chunks.length;
    for (const jpeg of jpegs) {
      k.writer.addPage(screenPage(jpeg));
      const mine = k.chunks.slice(before);
      expect(mine.filter(c => c === jpeg)).toHaveLength(1);
      before = k.chunks.length;
    }
    expect(k.writer.pageCount).toBe(48);
    k.writer.end();
    expect(k.writer.byteCount).toBe(k.bytes().length);
    expect((await PDFDocument.load(k.bytes())).getPageCount()).toBe(48);
    const text = Buffer.from(k.bytes()).toString('latin1');
    expect(text.startsWith('%PDF-1.7\n%')).toBe(true);
    expect(text.endsWith('%%EOF\n')).toBe(true);
    expect(text).toContain(`/ID [<${INFO.id}> <${INFO.id}>]`);
  }, 15_000);

  it('refuses what it cannot write, before writing anything of the page', () => {
    const k = keptWriter();
    const good = screenPage(flatJpeg(8, 8));
    const cmyk = flatJpeg(8, 8);
    const sof = cmyk.findIndex((b, i) => b === 0xff && cmyk[i + 1] === 0xc0);
    cmyk[sof + 9] = 4;
    const refused: [PdfPage, RegExp][] = [
      [{ ...good, images: [{ ...good.images[0], jpeg: Uint8Array.of(1, 2, 3) }] }, /not a JPEG/],
      [{ ...good, images: [good.images[0], { ...good.images[0], jpeg: cmyk }] }, /RGB only/],
      [{ ...good, bleed: { x: -1, y: 0, w: 10, h: 10 } }, /BleedBox/],
      [{ ...good, bleed: { x: 0, y: 0, w: 10, h: 10 }, trim: { x: 5, y: 5, w: 10, h: 10 } }, /TrimBox/],
      [{ ...good, size: { w: 0, h: 10 } }, /size/],
      [{ ...good, marks: [{ x1: NaN, y1: 0, x2: 1, y2: 1 }] }, /marks/],
      [{ ...good, fills: [{ box: { x: 0, y: 0, w: 1, h: 1 }, color: 'blue' }] }, /fills\[0\]: a #rrggbb/],
      [{ ...good, fills: [{ box: { x: 0, y: 0, w: 0, h: 1 }, color: '#000000' }] }, /fills\[0\]: a box/],
    ];
    const n = k.chunks.length;
    for (const [page, why] of refused) expect(() => k.writer.addPage(page)).toThrow(why);
    expect(k.chunks.length).toBe(n);
    expect(() => k.writer.end()).toThrow(PdfError);
    k.writer.addPage(good);
    k.writer.end();
    expect(() => k.writer.addPage(good)).toThrow(/ended/);
    expect(() => keptWriter({ ...INFO, id: 'not hex' })).toThrow(/hexadecimal/);
  });

  it('writes numbers, texts and dates as PDF reads them', () => {
    expect(pdfNumber(612.28346456)).toBe('612.2835');
    expect(pdfNumber(1e-7)).toBe('0');
    expect(pdfNumber(-1e-9)).toBe('0');
    expect(pdfText('é🌧')).toBe('<FEFF00E9D83CDF27>');
    expect(pdfDate(INFO.created)).toBe('(D:20261214101112Z)');
  });
});
