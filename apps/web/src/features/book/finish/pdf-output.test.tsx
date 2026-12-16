// @vitest-environment happy-dom
// « PDF » in « Terminer », over a book in memory opened from the studio (spec F-190…F-194, « Rapport d'impression
// avant le PDF imprimeur »; TS-TEL-08, TS-TEL-10, TS-IMP-07): Écran or Imprimeur; the print report first, a click on
// a risk closing the window on its page; the Écran margins recalled, the Impression ones offered, the book unchanged;
// the line on RGB colours and the text as an image; the cover's spine from the printer's figures; a file's progress,
// « Annuler » (nothing saved), the version kept after it; a soft book's binding line and its fix, its cover's section;
// a perfect bound book's cover with its spine from the printer's paper, a thin one's fix back to stapled.
import { createBook, makeFormat, px, type BookWithPages } from '@slopesque/book';
import { squareBook } from '@slopesque/book/fixtures';
import { addLayer, FULL_PROFILE, makeShape } from '@slopesque/draw';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrameLayout } from '../../../design';
import { saveAs } from '../../../lib/save-file';
import { fakeKit } from '../../draw/editor/test/fake-engine';
import { resetLater } from '../memory';
import { MemoryBooks, type BookStore } from '../storage';
import { Studio } from '../studio/Studio';
import { NOTHING_TO_SAY } from '../print-check/PrintCheckSection';
import { PDF_WARNINGS } from './PdfOutput';
import { loadChunksFirst } from '../test-chunks';
import { thumbsCaughtUp } from '../studio/test-support';

/** « Terminer » shown (its chunk loaded before: test-chunks.ts), on a busy machine. */
const LAZY_WINDOW = 8000;
loadChunksFirst();

const MB = 1024 * 1024;
const PERFECT = { kind: 'perfectbound', finish: 'paper' } as const;
const made = vi.hoisted(() => ({
  next: null as null | ((f: { blob: Blob; name: string }) => void),
  asked: [] as { what: string; options: unknown }[],
}));
/** A file that comes when the test says (`made.next`), at the page 20 of 48, stopped by the signal. */
const pending = vi.hoisted(
  () =>
    (what: string) =>
    (
      ctx: { signal?: AbortSignal; progress?: (done: number, total: number) => void },
      options: unknown,
    ): Promise<{ blob: Blob; name: string }> =>
      new Promise((resolve, reject) => {
        made.asked.push({ what, options });
        ctx.progress?.(20, 48);
        made.next = resolve;
        ctx.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError')));
      }),
);

vi.mock('../preview', async importOriginal => ({
  ...(await importOriginal<typeof import('../preview')>()),
  BookPreview: () => null,
}));
vi.mock('../export', async importOriginal => ({
  ...(await importOriginal<typeof import('../export')>()),
  makeScreenPdf: pending('screen'),
  makePrintPdf: pending('print'),
  makeCoverPdf: pending('cover'),
}));
vi.mock('./weights', () => ({
  useWeigh: () => () => ({
    publish: 3 * MB,
    html: 12 * MB,
    site: 3 * MB,
    epub: 2 * MB,
    pdfScreen: 4 * MB,
    pdfPrint: 9 * MB,
    pdfCover: 1.5 * MB,
  }),
}));
vi.mock('../../../lib/save-file', () => ({ saveAs: vi.fn() }));

const WIDE: FrameLayout = { width: 'wide', low: false };
let store: BookStore,
  n = 0;

beforeEach(() => resetLater());
afterEach(() => {
  cleanup();
  vi.mocked(saveAs).mockClear();
  made.next = null;
  made.asked = [];
});

/** A band of `w` × `h` mm, its top left corner at (x, y) mm, added to the page's drawing. */
function band(
  draw: ReturnType<typeof squareBook>['pages'][number]['draw'],
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const s = makeShape(draw, { shape: 'rect', w: px(w), h: px(h), strokeWidth: 0 }, { x: 0, y: 0 });
  const r = addLayer(draw, { ...s, name: 'Sapin', t: { ...s.t, x: px(x + w / 2), y: px(y + h / 2) } }, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return { draw: r.doc, id: s.id };
}

/** The square book (Écran margins): page 2 with a band against its outer cut, short of the bleed; page 3 with an
 *  important band 9 mm from its top, inside the Écran margins, outside the Impression ones. */
async function finishPdf() {
  const b = squareBook();
  const short = band(b.pages[2]!.draw, 3, 50, 20, 20);
  const high = band(b.pages[3]!.draw, 50, 9, 20, 20);
  b.pages[2] = { ...b.pages[2]!, draw: short.draw };
  b.pages[3] = { ...b.pages[3]!, draw: high.draw, important: [high.id] };
  return { b, win: await finishOn(b), short };
}

/** « Terminer » › « PDF » on this book, opened in the studio. */
async function finishOn(b: BookWithPages) {
  store = MemoryBooks.open(`http://s|pdf-${++n}`);
  await store.create(b);
  render(<Studio store={store} id={b.book.id} onBack={() => {}} kit={() => fakeKit().kit} layout={WIDE} />);
  await screen.findByRole('navigation', { name: 'Pages' });
  await thumbsCaughtUp();
  const bar = screen.getByRole('region', { name: 'Ma Petite Histoire' });
  await userEvent.click(within(bar).getByRole('button', { name: /Terminer/ }));
  const win = await screen.findByRole('dialog', { name: /^Terminer/ }, { timeout: LAZY_WINDOW });
  await userEvent.click(within(win).getByRole('button', { name: 'Suivant' }));
  await userEvent.click(within(win).getByRole('button', { name: /^PDF/ }));
  return win;
}
const printer = async (win: HTMLElement) => userEvent.click(within(win).getByRole('button', { name: 'Imprimeur' }));

describe('« PDF » › Imprimeur: the print report first', () => {
  it('says « 1 page à vérifier »; a click on the risk closes the window on its page', async () => {
    const { win } = await finishPdf();
    await printer(win);
    const report = within(win).getByRole('region', { name: 'Rapport d’impression' });
    expect(await within(report).findByText('Rapport d’impression · 1 page à vérifier')).toBeTruthy();
    const risk = within(report).getByRole('button', { name: /fond perdu/ });
    expect(risk.textContent).toMatch(/^2Le dessin|^2La forme/);
    expect(within(win).getByRole('button', { name: /Pages intérieures \(9 Mo\)/ })).toBeTruthy();
    await userEvent.click(risk);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Terminer/ })).toBeNull());
    const thumb = screen.getByRole('button', { name: /, 2$/ });
    await waitFor(() => expect(thumb.getAttribute('aria-current')).toBe('page'));
  });

  it('recalls the Écran margins, and reads the report with the Impression ones, the book unchanged', async () => {
    const { b, win } = await finishPdf();
    await printer(win);
    const report = within(win).getByRole('region', { name: 'Rapport d’impression' });
    await within(report).findByText(/1 page à vérifier/);
    expect(within(report).getByText(/Tes marges sont réduites \(profil Écran\)/)).toBeTruthy();
    await userEvent.click(within(report).getByRole('button', { name: 'Voir avec les marges d’impression' }));
    expect(await within(report).findByText('Rapport d’impression · 2 pages à vérifier')).toBeTruthy();
    expect(within(report).getByRole('button', { name: /^3.*zone de sécurité/ })).toBeTruthy();
    expect(within(report).getByText(/le livre garde ses marges Écran/)).toBeTruthy();
    const kept = await store.open(b.book.id);
    expect(kept.ok && kept.book.format).toEqual(makeFormat('square', 'screen'));
    await userEvent.click(within(report).getByRole('button', { name: 'Revenir aux marges du livre' }));
    expect(await within(report).findByText(/1 page à vérifier/)).toBeTruthy();
  });

  it('a printer’s PDF: its progress, « Annuler » saves nothing; made again, saved as « PDF imprimeur du … »', async () => {
    const { b, win } = await finishPdf();
    await printer(win);
    const interior = within(win).getByRole('button', { name: /Pages intérieures/ });
    await userEvent.click(interior);
    expect(await within(win).findByText(/Préparation des pages \(20\/48\)/)).toBeTruthy();
    expect(made.asked).toEqual([{ what: 'print', options: { marks: true } }]);
    await userEvent.click(within(win).getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(within(win).queryByText(/Préparation des pages/)).toBeNull());
    expect(saveAs).not.toHaveBeenCalled();

    await userEvent.click(within(win).getByRole('checkbox', { name: 'Traits de coupe' }));
    await userEvent.click(interior);
    await waitFor(() => expect(made.next).toBeTruthy());
    expect(made.asked[1]).toEqual({ what: 'print', options: { marks: false } });
    made.next!({ blob: new Blob(['%PDF-1.7']), name: `${b.book.slug}-imprimeur.pdf` });
    expect(await within(win).findByText(new RegExp(`${b.book.slug}-imprimeur\\.pdf enregistré`))).toBeTruthy();
    await waitFor(async () =>
      expect((await store.versions(b.book.id)).some(v => /^PDF imprimeur du /.test(v.name))).toBe(true),
    );
  });

  it('the cover: its spine from the paper and the board, a wrong figure said, the template said generic', async () => {
    const { win } = await finishPdf();
    await printer(win);
    const cover = within(win).getByRole('region', { name: 'Couverture' });
    expect(within(cover).getByText(/Gabarit générique : vérifie-le avec celui de ton imprimeur/)).toBeTruthy();
    expect(
      within(cover).getByText(/Dos de 5,2 mm pour 4 pages \(2 feuilles × 0,1 mm \+ 2 cartons de 2,5 mm\)/),
    ).toBeTruthy();
    const paper = within(cover).getByRole('textbox', { name: /Papier/ });
    await userEvent.clear(paper);
    await userEvent.type(paper, 'épais');
    expect(within(cover).getByText('Entre 0,05 et 0,5 mm.')).toBeTruthy();
    const make = within(cover).getByRole('button', { name: /Couverture \(1,5 Mo\)/ });
    expect((make as HTMLButtonElement).disabled).toBe(true);
    await userEvent.clear(paper);
    await userEvent.type(paper, '0,15');
    expect(within(cover).getByText(/Dos de 5,3 mm pour 4 pages/)).toBeTruthy();
    await userEvent.click(within(cover).getByRole('checkbox', { name: 'Repères de pli' }));
    await userEvent.click(make);
    await waitFor(() => expect(made.asked).toHaveLength(1));
    expect(made.asked[0]).toEqual({ what: 'cover', options: { paperMm: 0.15, boardMm: 2.5, marks: false } });
    expect(await within(win).findByText(/Préparation de la couverture/)).toBeTruthy();
  });
});

describe('« PDF » › Écran', () => {
  it('in spreads when asked, saved as « PDF écran du … »; the line on colours and text unfolds', async () => {
    const { b, win } = await finishPdf();
    const warnings = within(win).getByText(PDF_WARNINGS.summary).closest('details');
    expect(warnings?.open).toBe(false);
    expect(warnings?.textContent).toContain('RVB');
    expect(warnings?.textContent).toContain('ni sélectionnable ni vectoriel');
    await userEvent.click(within(win).getByRole('checkbox', { name: /En planches/ }));
    await userEvent.click(within(win).getByRole('button', { name: /Télécharger le PDF écran \(4 Mo\)/ }));
    await waitFor(() => expect(made.next).toBeTruthy());
    expect(made.asked).toEqual([{ what: 'screen', options: { spreads: true } }]);
    made.next!({ blob: new Blob(['%PDF-1.7']), name: `${b.book.slug}-ecran.pdf` });
    await waitFor(async () =>
      expect((await store.versions(b.book.id)).some(v => /^PDF écran du /.test(v.name))).toBe(true),
    );
  });
});

describe('« PDF » › Imprimeur of a soft book (F-065b, F-193b)', () => {
  const soft = () =>
    createBook({
      title: 'Le petit journal',
      author: 'Léa',
      shape: 'square',
      interiorPages: 6,
      binding: { kind: 'softcover', finish: 'print' },
    });

  it('reports the missing pages first; « Ajouter 2 pages » adds them at the end', async () => {
    const win = await finishOn(soft());
    await printer(win);
    const report = within(win).getByRole('region', { name: 'Rapport d’impression' });
    expect(await within(report).findByText(/il manque 2 pages intérieures/)).toBeTruthy();
    expect(within(report).queryByText(NOTHING_TO_SAY)).toBeNull();
    await userEvent.click(within(report).getByRole('button', { name: 'Ajouter 2 pages' }));
    await waitFor(() => expect(within(report).queryByText(/il manque/)).toBeNull());
    expect(await within(report).findByText(NOTHING_TO_SAY)).toBeTruthy();
    expect(screen.getByRole('button', { name: /, 8$/, hidden: true })).toBeTruthy();
  });

  it('its cover: two pages, no paper nor board, its cut and fold marks', async () => {
    const win = await finishOn(soft());
    await printer(win);
    const cover = within(win).getByRole('region', { name: 'Couverture' });
    expect(within(cover).getByText(/^Deux pages : l’extérieur et l’intérieur de la couverture/)).toBeTruthy();
    expect(within(cover).queryByRole('textbox')).toBeNull();
    expect(within(cover).queryByText(/Dos de/)).toBeNull();
    expect(within(cover).getByText(/décalage des feuilles d’un livre agrafé/)).toBeTruthy();
    await userEvent.click(within(cover).getByRole('checkbox', { name: 'Traits de coupe et repère de pli' }));
    await userEvent.click(within(cover).getByRole('button', { name: /Couverture \(1,5 Mo\)/ }));
    await waitFor(() => expect(made.asked).toHaveLength(1));
    expect(made.asked[0]).toEqual({ what: 'cover', options: { paperMm: 0.1, boardMm: 2.5, marks: false } });
  });
});

describe('« PDF » › Imprimeur of a perfect bound book (R2B-02)', () => {
  const perfect = (interiorPages: number) =>
    createBook({ title: 'Recueil', author: 'Léa', shape: 'square', interiorPages, binding: PERFECT });
  it('its cover: the spine from the paper by page; too thin, « Passer en non relié (agrafé) » in one click', async () => {
    const win = await finishOn(perfect(12));
    await printer(win);
    const report = within(win).getByRole('region', { name: 'Rapport d’impression' });
    expect(await within(report).findByText(/^Moins de 32 pages intérieures/)).toBeTruthy();
    const cover = within(win).getByRole('region', { name: 'Couverture' });
    expect(
      within(cover).getByText(/Dos de 1,32 mm pour 12 pages \(12 × 0,06 mm \+ 0,6 mm de couverture\)/),
    ).toBeTruthy();
    const paper = within(cover).getByRole('textbox', { name: 'Papier (mm par page)' });
    await userEvent.clear(paper);
    await userEvent.type(paper, '0,1');
    expect(within(cover).getByText(/Dos de 1,8 mm pour 12 pages/)).toBeTruthy();
    await userEvent.click(within(cover).getByRole('button', { name: /Couverture \(1,5 Mo\)/ }));
    await waitFor(() => expect(made.asked).toHaveLength(1));
    expect(made.asked[0]).toEqual({ what: 'cover', options: { paperMm: 0.1, boardMm: 2.5, marks: true } });
    made.next!({ blob: new Blob(['%PDF-1.7']), name: 'recueil-couverture.pdf' });
    await userEvent.click(within(report).getByRole('button', { name: 'Passer en non relié (agrafé)' }));
    await waitFor(() => expect(within(report).queryByText(/^Moins de 32/)).toBeNull());
    expect(await within(win).findByText(/décalage des feuilles d’un livre agrafé/)).toBeTruthy();
  });
});
