// The book's binding changed in the studio (openspec add-book-app, book-app « Structure du livre »; spec F-069d): one
// step of the structure's history, undone and done again like a page deleted, without a confirmation. « Relié » ↔
// « Non relié » lays the two covers on the other surface (`@slopesque/book` rebindPage: no layer moved against the
// finished page; their editor's past dropped, of the old size) and marks them « à vérifier »; undone, the binding and
// the covers come back exactly as they were, their past too. A finish alone (« Impression » ↔ « Papier »), or one soft
// binding for the other (« Non relié » ↔ « Dos carré collé »), changes no page. The cover open is mounted again on its new surface.
import { coversMove, rebindBook, rebindPage, sameBinding, type Binding } from '@slopesque/book';
import { pushed, slotsOf } from './history';
import type { PageSlot } from './state';
import type { Session } from './structure';

/** The book bound with `binding`, one step; false when nothing changes or a cover does not read back. */
export async function rebind(x: Session, binding: Binding): Promise<boolean> {
  for (let tries = 0; tries < 2; tries++) {
    const book = x.s.getState().book;
    if (sameBinding(book.binding, binding)) return false;
    const covers = !coversMove(book.binding, binding)
      ? []
      : book.pages.filter(p => p.role === 'cover-front' || p.role === 'cover-back').map(p => p.id);
    const read = await slotsOf(x, covers);
    if (!read) return false;
    const st = x.s.getState();
    if (st.book !== book) continue; // changed meanwhile: made again
    const slots = new Map(st.slots);
    const back: PageSlot[] = [];
    for (const slot of read) {
      const page = rebindPage(slot.page, book, binding);
      if (page === slot.page) continue;
      back.push(slot);
      slots.set(page.id, { ...slot, page, past: [], dirty: true });
    }
    st.set({
      book: rebindBook(book, binding),
      slots,
      bookDirty: true,
      ...pushed(st, back, null),
      ...(back.some(s => s.page.id === st.current) && { generation: st.generation + 1 }),
    });
    x.saver.touch();
    return true;
  }
  return false;
}
