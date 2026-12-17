// The print alerts marked « Contrôlé » (openspec add-book-app, « Alertes contrôlées »; spec F-097e; R3-07): an alert
// checked, or given back, by its key (`@slopesque/book` print-check/keys.ts) — a page's in the page, the book's own
// lines in the book —, one step of the structure's history (history.ts: undoing it gives back the keys alone, the page
// keeping its content). The page's dot follows at once: its reference counts only the alerts still to check.
import { toggleKey, type Page } from '@slopesque/book';
import { pushed, withAlertCounts } from './history';
import { loadPage } from './pages';
import type { Session } from './structure';

/** The alert `key` of the page `pageId` (null: one of the book's lines) checked, or given back; false when its page
 *  does not read. */
export async function toggleCheck(x: Session, pageId: string | null, key: string): Promise<boolean> {
  if (pageId === null) {
    const st = x.s.getState();
    const checks = { page: null, keys: st.book.checked };
    st.set({
      book: { ...st.book, checked: toggleKey(st.book.checked, key) },
      bookDirty: true,
      ...pushed(st, [], null, null, checks),
    });
    x.saver.touch();
    return true;
  }
  const read = await loadPage(x, pageId);
  const st = x.s.getState();
  const slot = st.slots.get(pageId) ?? read;
  if (!slot || !st.book.pages.some(p => p.id === pageId)) return false;
  const page: Page = { ...slot.page, checked: toggleKey(slot.page.checked, key) };
  st.set({
    slots: new Map(st.slots).set(pageId, { ...slot, page, dirty: true }),
    book: withAlertCounts(st.book, page),
    bookDirty: true,
    ...pushed(st, [], null, null, { page: pageId, keys: slot.page.checked }),
  });
  x.saver.touch();
  return true;
}
