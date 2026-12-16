// The PDF downloads (spec F-190…F-194, T-260…T-264): the screen PDF (`<slug>-ecran.pdf`: its pages or its spreads,
// about 200 dpi), the printer's interior pages (`<slug>-imprimeur.pdf`: 300 dpi, the bleed, the trim marks if asked)
// and the printer's cover (`<slug>-couverture.pdf`: a hard book's one page, its spine from the printer's figures, the
// fold marks if asked; a soft book's two, the outside and the inside of its cover, the cut and fold marks if asked).
// Each planned by `@slopesque/book/pdf` (loaded at the first PDF), its pictures taken from the render pipeline
// in JPEG, one at a time; each page written, then let go before the next is rendered. The progress after each picture;
// stopped when asked, nothing kept.
import { endpaperLook, isSoft, pageLabel, spineLayout, type Book, type RenderTarget } from '@slopesque/book';
import type { CoverPlanOptions, PdfImage, PdfInfo, PdfSource, PlannedPage } from '@slopesque/book/pdf';
import { ENDPAPER, SPINE } from '../render';
import { BuildError } from './build';
import type { MadeFile, OutputContext } from './outputs';
import { makePdf } from './pdf';

const PRODUCER = 'Ma Petite Histoire';

/** The printer's cover: its marks, the paper's and the board's thickness (mm; a hard cover's spine). */
export type CoverPdfOptions = Omit<CoverPlanOptions, 'spineColor' | 'endpaperColor'>;

const pdfInfo = (book: Book, now: Date): PdfInfo => ({
  title: book.title,
  author: book.author,
  lang: book.language,
  created: now,
  producer: PRODUCER,
  id: null,
});

/** What the render pipeline calls a picture's source, and how it is said when it does not render. */
function named(book: Book, source: PdfSource): { what: string; said: string } {
  if (source.kind === 'spine') return { what: SPINE, said: 'La tranche' };
  if (source.kind === 'endpaper')
    return { what: ENDPAPER, said: isSoft(book) ? 'L’intérieur de la couverture' : 'La garde' };
  const ref = book.pages[source.index];
  return { what: ref?.id ?? '', said: `La page ${pageLabel(book.pages, source.index)}` };
}

/** A PDF of these pages, their pictures rendered for `target`. */
async function plannedPdf(
  ctx: OutputContext,
  book: Book,
  plan: readonly PlannedPage[],
  target: RenderTarget,
  name: string,
): Promise<MadeFile> {
  const { renders, signal } = ctx;
  const total = plan.reduce((n, p) => n + p.pictures.length, 0);
  let done = 0;
  const blob = await makePdf({
    info: pdfInfo(book, ctx.now),
    count: plan.length,
    page: async index => {
      const { pictures, ...page } = plan[index]!;
      const images: PdfImage[] = [];
      for (const { source, box } of pictures) {
        signal?.throwIfAborted();
        const { what, said } = named(book, source);
        const picture = await renders.picture(what, target);
        if (!picture) throw new BuildError(`${said} ne se rend pas.`);
        images.push({ jpeg: new Uint8Array(await picture.arrayBuffer()), box });
        signal?.throwIfAborted();
        ctx.progress?.(++done, total);
      }
      return { ...page, images };
    },
    ...(signal && { signal }),
  });
  return { blob, name };
}

/** « PDF écran »: a page a page of the book, or (`spreads`) the open book's spreads, about 200 dpi. */
export async function makeScreenPdf(ctx: OutputContext, o: { spreads: boolean }): Promise<MadeFile> {
  const book = ctx.renders.book;
  const { screenPlan } = await import('@slopesque/book/pdf');
  return plannedPdf(ctx, book, screenPlan(book, o.spreads), 'pdf-screen', `${book.slug}-ecran.pdf`);
}

/** « PDF imprimeur »: the interior pages at 300 dpi with their bleed, and (`marks`) their trim marks. */
export async function makePrintPdf(ctx: OutputContext, o: { marks: boolean }): Promise<MadeFile> {
  const book = ctx.renders.book;
  const { printPlan } = await import('@slopesque/book/pdf');
  return plannedPdf(ctx, book, printPlan(book, o.marks), 'print', `${book.slug}-imprimeur.pdf`);
}

/** « PDF couverture »: a hard book's cover in one page, from the two covers and the spine (its colour under it); a soft
 *  book's in two, the covers outside, their inner faces inside (their colour under them). */
export async function makeCoverPdf(ctx: OutputContext, o: CoverPdfOptions): Promise<MadeFile> {
  const book = ctx.renders.book;
  const { coverPlan } = await import('@slopesque/book/pdf');
  const front = book.pages[0];
  const background = front ? ((await ctx.renders.page(front.id))?.draw.canvas.background ?? null) : null;
  const plan = coverPlan(book, {
    ...o,
    spineColor: spineLayout(book, background).color,
    endpaperColor: endpaperLook(book, background).color,
  });
  return plannedPdf(ctx, book, plan, 'print', `${book.slug}-couverture.pdf`);
}
