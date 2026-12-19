// What the studio does to a page from outside its editor (openspec add-book-app, book-app « Propriétés », « Fond de
// page », « Calque texte riche et modèle « page texte » »; spec F-054, F-056, F-058, F-070): its background, « Faire de
// cette page une page texte », « Ajuster la zone aux marges »; on the page open, through
// the editor's handle — each change a step of its history, undone like a gesture —; on another page, in its content
// (it waits to be written). The page's own fields (its main text, its important layers) follow in the session.
import {
  adjustMainText,
  BOOK_PAGE_PROFILE,
  makeTextPage as toTextPage,
  type Book,
  type Page,
  type TextPageRefusal,
} from '@slopesque/book';
import { addLayer, makeImage, setBackground, type DrawDocument, type Id } from '@slopesque/draw';
import { compressPicture } from '../../../lib/keep-picture';
import type { Live } from '../session/live';
import { loadPage } from '../session/pages';
import { pageChanged } from '../session/saver';
import { indexOf } from '../session/state';
import { promote } from '../session/structure';

/** The side a picture of the page is kept at: the page's longest side. */
const pictureSide = (doc: DrawDocument) => Math.max(doc.canvas.width, doc.canvas.height);

/** `change` on the page `id`'s drawing: through the editor when it is open there, else in its content. */
export async function changeDraw(
  live: Live,
  id: string,
  change: (doc: DrawDocument) => DrawDocument,
  o: { blobs?: ReadonlyMap<string, Blob>; gesture?: string } = {},
): Promise<boolean> {
  const editor = live.editor.page === id ? live.editor.current : null;
  const { blobs, gesture } = o;
  if (editor)
    return editor.apply(change, {
      ...(blobs && { blobs: new Map(blobs) }),
      ...(gesture !== undefined && { gesture }),
    });
  const slot = await loadPage(live, id);
  if (!slot) return false;
  const draw = change(slot.page.draw);
  if (draw === slot.page.draw) return false;
  pageChanged(live.s, id, p => ({ ...p, draw }));
  if (blobs?.size) {
    const now = live.s.getState();
    const cur = now.slots.get(id);
    if (cur) now.set({ slots: new Map(now.slots).set(id, { ...cur, blobs: new Map([...cur.blobs, ...blobs]) }) });
  }
  live.saver.touch();
  return true;
}

/** The page's own fields changed (its main text, its important layers, its name). */
export function changePage(live: Live, id: string, change: (p: Page) => Page) {
  if (pageChanged(live.s, id, change)) live.saver.touch();
}

/** The page's background colour (`#rrggbbaa`; null: none). */
export const setPageColour = (live: Live, id: string, colour: string | null, picking = false) =>
  changeDraw(live, id, d => setBackground(d, colour), picking ? { gesture: 'page-colour' } : {});

/** A picture as the page's background: kept as a file of the book, a layer pinned at the bottom covering the page. */
export async function setPageImage(live: Live, id: string, file: Blob): Promise<boolean> {
  const slot = await loadPage(live, id);
  if (!slot) return false;
  const kept = await compressPicture(file, pictureSide(slot.page.draw));
  const blobs = new Map([[kept.id, kept.blob]]);
  return changeDraw(
    live,
    id,
    d => {
      const doc = { ...d, assets: { ...d.assets, [kept.id]: kept.asset } };
      const { width: w, height: h } = doc.canvas;
      const k = Math.max(w / kept.asset.w, h / kept.asset.h);
      const layer = makeImage(
        doc,
        { asset: kept.id, w: kept.asset.w, h: kept.asset.h },
        { x: w / 2, y: h / 2, scaleX: k, scaleY: k },
      );
      const r = addLayer(doc, { ...layer, name: 'Fond', pin: 'bottom', locked: true }, BOOK_PAGE_PROFILE);
      if (!r.ok) return d;
      // the old background picture goes: one pinned layer
      return { ...r.doc, layers: r.doc.layers.filter((l, i) => i === 0 || l.pin !== 'bottom') };
    },
    { blobs },
  );
}

/** What « Faire de cette page une page texte » did: made, refused by the model, or the page unread. */
export type TextPageResult = 'made' | TextPageRefusal | 'unread';

/** « Faire de cette page une page texte » (the model's makeTextPage): the main text under the page's layers, its
 *  drawing one step of the page's history (through the editor when it is open there), the page's main text and
 *  important layers with it; a blank page added at the end becomes a page like the others; opened to be written, as
 *  a page made as a text page. */
export async function makeTextPage(live: Live, id: string): Promise<TextPageResult> {
  const book = live.s.getState().book;
  const number = indexOf(book, id);
  const ref = book.pages[number];
  const slot = await loadPage(live, id);
  if (!slot || !ref) return 'unread';
  const out: { r: ReturnType<typeof toTextPage> | null } = { r: null };
  await changeDraw(live, id, d => {
    const r = toTextPage({ ...slot.page, role: ref.role, draw: d }, book.format, number);
    out.r = r;
    return r.ok ? r.page.draw : d;
  });
  const { r } = out;
  if (!r) return 'unread';
  if (!r.ok) return r.reason;
  const { mainText, important } = r.page;
  changePage(live, id, p => ({ ...p, mainText, important }));
  promote(live, id);
  live.s.getState().set({ writeOnOpen: id });
  return 'made';
}

/** The page's main text laid again in the zone of the book's margins, at the size it had in `before` (the format it
 *  was laid for); false: it has none, or nothing moved. */
export async function fitTextZone(live: Live, id: string, before: Book['format']) {
  const book = live.s.getState().book;
  const number = indexOf(book, id);
  const slot = await loadPage(live, id);
  if (!slot?.page.mainText) return false;
  return changeDraw(live, id, d => adjustMainText({ ...slot.page, draw: d }, before, book.format, number).draw);
}

/** « Ajuster la zone aux marges » (a text page's menu and its Page tab): its main text back at the book's margins, at
 *  its size (narrow, normal, wide), one step of the page's history; what it says. */
export async function fitPageZone(live: Live, id: string): Promise<string> {
  const moved = await fitTextZone(live, id, live.s.getState().book.format);
  return moved ? 'Zone de texte ajustée aux marges.' : 'La zone de texte est déjà aux marges.';
}

/** Every interior page's main text laid again at the book's margins (`before`: the format they were laid for); how
 *  many moved. */
export async function fitAllTextZones(live: Live, before: Book['format']) {
  let n = 0;
  for (const ref of live.s.getState().book.pages) {
    if (ref.role === 'interior' && (await fitTextZone(live, ref.id, before))) n++;
  }
  return n;
}

/** These layers important for the print, or not (the page's list). */
export function setImportant(live: Live, id: string, ids: readonly Id[], on: boolean) {
  changePage(live, id, p => ({
    ...p,
    important: on ? [...new Set([...p.important, ...ids])] : p.important.filter(x => !ids.includes(x)),
  }));
}
