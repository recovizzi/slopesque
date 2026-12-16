// The PDF downloads made from the render pipeline (F-191…F-193b, T-264, TESTS.md X-P1, X-P3, X-P4, X-P7; R2B-01,
// R2B-02): each picture asked for its target, one at a time, the pages and their boxes as planned, the cover's spine
// in its colour, a stapled book's cover in two pages without a spine and a perfect bound one's with it, the garde
// clipped edge to edge, the progress after each picture, the stop between two. The pages are rendered by a stand-in (a
// small JPEG); the files' structure is read back by pdf-lib in packages/book (layout.test.ts), the boxes here from the
// file's text.
import {
  coverTemplate,
  perfectSpineMm,
  rebindBook,
  rebindPage,
  sheetCount,
  spineLayout,
  type Binding,
  type RenderSpec,
} from '@slopesque/book';
import { drawnBook } from '@slopesque/book/fixtures';
import { MARK_ROOM_MM, PT_PER_MM } from '@slopesque/book/pdf';
import { describe, expect, it } from 'vitest';
import { BookRenders, ENDPAPER, SPINE, type Rasterizer } from '../render';
import { MemoryBooks } from '../storage';
import type { OutputContext } from './outputs';
import { makeCoverPdf, makePrintPdf, makeScreenPdf } from './pdf-outputs';
import { flatJpeg } from './test-support';

const SOFT: Binding = { kind: 'softcover', finish: 'print' };
const PERFECT: Binding = { kind: 'perfectbound', finish: 'print' };

/** The drawn book, hard bound or bound `binding`: a soft one's covers laid as pages. */
function drawn(interior: number, binding: Binding | null) {
  const made = drawnBook('square', interior);
  if (!binding) return made;
  return { book: rebindBook(made.book, binding), pages: made.pages.map(p => rebindPage(p, made.book, binding)) };
}

let n = 0;
async function opened(interior = 4, binding: Binding | null = null) {
  const asked: { doc: number; spec: RenderSpec }[] = [];
  const raster: Rasterizer = {
    still: async (doc, _blobs, spec) => {
      asked.push({ doc: doc.canvas.width, spec });
      return new Blob([new Uint8Array(flatJpeg(8, 8))], { type: spec.type });
    },
    release: () => {},
  };
  const store = MemoryBooks.open(`test-pdf-${++n}`);
  const made = drawn(interior, binding);
  await store.create(made);
  const o = await store.open(made.book.id);
  if (!o.ok) throw new Error('not opened');
  const renders = new BookRenders(store, made.book.id, o.book, raster);
  const progress: string[] = [];
  const ctx: OutputContext = {
    renders,
    sound: async () => null,
    extensionVersion: '0.2.0',
    now: new Date('2026-12-14T10:00:00.000Z'),
    progress: (done, total) => progress.push(`${done}/${total}`),
  };
  return { made, renders, ctx, asked, progress };
}

const textOf = async (blob: Blob) => new TextDecoder('latin1').decode(new Uint8Array(await blob.arrayBuffer()));
/** Each page's boxes in millimetres, as written. */
async function boxes(blob: Blob, name: 'MediaBox' | 'BleedBox' | 'TrimBox') {
  const found = [...(await textOf(blob)).matchAll(new RegExp(`/${name} \\[([^\\]]+)\\]`, 'g'))];
  return found.map(m => {
    const [x0, y0, x1, y1] = m[1]!.split(' ').map(v => Number(v) / PT_PER_MM);
    return { x: x0!, y: y0!, w: x1! - x0!, h: y1! - y0! };
  });
}
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);

describe('the screen PDF', () => {
  it('a page a page: every page of the book in its pdf-screen picture, named <slug>-ecran.pdf', async () => {
    const { made, ctx, asked, progress } = await opened();
    const file = await makeScreenPdf(ctx, { spreads: false });
    expect(file.name).toBe(`${made.book.slug}-ecran.pdf`);
    expect(file.blob.type).toBe('application/pdf');
    expect(await boxes(file.blob, 'MediaBox')).toHaveLength(6);
    expect(asked.map(a => a.spec.target)).toEqual(Array(6).fill('pdf-screen'));
    expect(progress).toEqual(['1/6', '2/6', '3/6', '4/6', '5/6', '6/6']);
    expect(await boxes(file.blob, 'TrimBox')).toEqual([]);
  });

  it('in spreads: the covers alone, the interior pages two by two, the endpapers facing the first and the last', async () => {
    const { ctx, asked, renders } = await opened();
    const file = await makeScreenPdf(ctx, { spreads: true });
    const media = await boxes(file.blob, 'MediaBox');
    expect(media).toHaveLength(5);
    close(media[1]!.w, 432);
    close(media[2]!.w, 432);
    // the endpaper rendered once, then taken from the render cache
    expect(asked).toHaveLength(7);
    const endpaper = renders.spec(ENDPAPER, 'pdf-screen')!;
    expect(asked.filter(a => a.spec.box.w === endpaper.box.w && a.spec.box.h === endpaper.box.h)).toHaveLength(1);
    expect((await textOf(file.blob)).match(/ Do Q/g)).toHaveLength(8);
  });
});

describe('the printer’s PDF', () => {
  it('its interior pages at 300 dpi, the bleed on the outer edge, the trim marks’ room when asked (X-P3)', async () => {
    const { made, ctx, asked } = await opened();
    const file = await makePrintPdf(ctx, { marks: true });
    expect(file.name).toBe(`${made.book.slug}-imprimeur.pdf`);
    expect(asked.map(a => a.spec.target)).toEqual(Array(4).fill('print'));
    expect(asked.every(a => a.spec.maxSide === null && a.spec.quality === 0.95)).toBe(true);
    const [media, bleed, trim] = await Promise.all(
      (['MediaBox', 'BleedBox', 'TrimBox'] as const).map(b => boxes(file.blob, b)),
    );
    expect(trim).toHaveLength(4);
    trim.forEach((t, i) => {
      close(t.w, 216);
      close(bleed[i]!.w, 219);
      close(bleed[i]!.h, 222);
      close(media[i]!.w, 219 + 2 * MARK_ROOM_MM);
      // page 1 on the right: no bleed on its left, the binding's side
      close(t.x - bleed[i]!.x, i % 2 === 0 ? 0 : 3);
    });
    expect((await textOf(file.blob)).match(/ l S\n/g)).toHaveLength(4 * 8);
    const plain = await makePrintPdf(ctx, { marks: false });
    expect((await boxes(plain.blob, 'MediaBox')).map(m => m.w.toFixed(2))).toEqual(Array(4).fill('219.00'));
  });

  it('stops between two pictures when asked: nothing made, nothing more rendered (X-P7)', async () => {
    const { ctx, asked } = await opened(8);
    const stop = new AbortController();
    const made = makePrintPdf(
      {
        ...ctx,
        signal: stop.signal,
        progress: done => {
          if (done === 3) stop.abort();
        },
      },
      { marks: false },
    );
    await expect(made).rejects.toThrow(/abort/i);
    expect(asked).toHaveLength(3);
  });
});

describe('the printer’s cover', () => {
  it('one page from the two covers and the spine, its spine as the printer’s figures make it (X-P4)', async () => {
    const { made, ctx, asked, renders } = await opened(24);
    const file = await makeCoverPdf(ctx, { paperMm: 0.15, boardMm: 2, marks: false });
    expect(file.name).toBe(`${made.book.slug}-couverture.pdf`);
    expect(asked.map(a => a.spec.target)).toEqual(['print', 'print', 'print']);
    expect(asked[0]!.spec.box).toEqual(renders.spec(SPINE, 'print')!.box);
    const t = coverTemplate(made.book.format, made.book, { sheets: sheetCount(24), paperMm: 0.15, boardMm: 2 });
    close(t.spine.w, 12 * 0.15 + 4);
    const [media] = await boxes(file.blob, 'MediaBox');
    close(media!.w, t.size.w);
    close(media!.h, t.size.h);
    const spine = spineLayout(made.book, made.pages[0]!.draw.canvas.background).color;
    const rgb = [1, 3, 5].map(i => String(Math.round((parseInt(spine.slice(i, i + 2), 16) / 255) * 1e4) / 1e4));
    expect(await textOf(file.blob)).toContain(`/CS0 cs ${rgb.join(' ')} sc`);
  });
});

const rgbOf = (hex: string) =>
  [1, 3, 5].map(i => String(Math.round((parseInt(hex.slice(i, i + 2), 16) / 255) * 1e4) / 1e4)).join(' ');

describe('a soft book’s printer’s PDFs (F-193b)', () => {
  it('its cover: two pages, TrimBox 2W × H, BleedBox 2W + 6 × H + 6, no spine (X-P4)', async () => {
    const { made, ctx, asked, renders } = await opened(24, SOFT);
    const file = await makeCoverPdf(ctx, { paperMm: 0.15, boardMm: 2, marks: false });
    expect(file.name).toBe(`${made.book.slug}-couverture.pdf`);
    const [media, bleed, trim] = await Promise.all(
      (['MediaBox', 'BleedBox', 'TrimBox'] as const).map(b => boxes(file.blob, b)),
    );
    expect(trim).toHaveLength(2);
    trim.forEach((t, i) => {
      close(t.w, 2 * 216);
      close(t.h, 216);
      close(bleed[i]!.w, 2 * 216 + 6);
      close(bleed[i]!.h, 216 + 6);
      close(t.x - bleed[i]!.x, 3);
      close(t.y - bleed[i]!.y, 3);
      expect(media[i]).toEqual(bleed[i]);
    });
    // the two covers' print pictures, then the inner face once (the second from the render cache); no spine
    expect(asked.map(a => a.spec.target)).toEqual(['print', 'print', 'print']);
    const pictures = [made.pages.at(-1)!.id, made.pages[0]!.id, ENDPAPER];
    expect(asked.map(a => a.spec.box)).toEqual(pictures.map(what => renders.spec(what, 'print')!.box));
    expect((await textOf(file.blob)).match(/ Do Q/g)).toHaveLength(4);
    // the garde edge to edge, its bleed too, each half clipped at the fold; no colour under it
    expect((await textOf(file.blob)).match(/ re W n /g)).toHaveLength(2);
    expect(await textOf(file.blob)).not.toContain('/CS0 cs');
  });

  it('its cover’s marks: the cut and the fold, in their room', async () => {
    const { ctx } = await opened(4, SOFT);
    const file = await makeCoverPdf(ctx, { paperMm: 0.1, boardMm: 2.5, marks: true });
    const media = await boxes(file.blob, 'MediaBox');
    media.forEach(m => close(m.w, 2 * 216 + 6 + 2 * MARK_ROOM_MM));
    expect((await textOf(file.blob)).match(/ l S\n/g)).toHaveLength(2 * 10);
  });

  it('its interior pages: the printer’s PDF unchanged, a page an interior page', async () => {
    const { ctx, asked } = await opened(8, SOFT);
    const file = await makePrintPdf(ctx, { marks: false });
    expect(await boxes(file.blob, 'TrimBox')).toHaveLength(8);
    expect(asked.map(a => a.spec.target)).toEqual(Array(8).fill('print'));
  });
});

describe('a perfect bound book’s printer’s cover (R2B-02)', () => {
  it('two pages, its spine between the covers on its colour, the garde clipped short of the glue', async () => {
    const { made, ctx, asked, renders } = await opened(24, PERFECT);
    const file = await makeCoverPdf(ctx, { paperMm: 0.06, boardMm: 2, marks: false });
    const trim = await boxes(file.blob, 'TrimBox');
    expect(trim).toHaveLength(2);
    for (const t of trim) close(t.w, 2 * 216 + perfectSpineMm(24));
    const pictures = [SPINE, made.pages.at(-1)!.id, made.pages[0]!.id, ENDPAPER];
    expect(asked.map(a => a.spec.box)).toEqual(pictures.map(what => renders.spec(what, 'print')!.box));
    const text = await textOf(file.blob);
    expect(text.match(/ Do Q/g)).toHaveLength(5);
    expect(text.match(/ re W n /g)).toHaveLength(2);
    const spine = spineLayout(made.book, made.pages[0]!.draw.canvas.background).color;
    expect(text).toContain(`/CS0 cs ${rgbOf(spine)} sc`);
  });
});
