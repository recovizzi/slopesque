// The pages of the open book as the print check reads them (the Impression tab's « Tout le livre »; spec F-097d): a
// page in memory as it is now (kept as the last seen), another as it was last written — read once for each writing
// (its reference's date), kept for the session.
import type { Page, PageRef } from '@slopesque/book';
import type { StudioCtx } from './pages';
import type { PageSlot, StudioStore } from './state';

const kept = new WeakMap<StudioStore, Map<string, { at: string; page: Page }>>();

/** The reader of the session's pages by their reference, those in memory as `slots` has them (a new reader for new
 *  slots); null: the page does not read back. */
export function pageReader(c: StudioCtx, slots: ReadonlyMap<string, PageSlot>): (ref: PageRef) => Promise<Page | null> {
  return async ref => {
    let map = kept.get(c.s);
    if (!map) kept.set(c.s, (map = new Map()));
    // in memory: the newest, and what is written of it next (a mark « Contrôlé » keeps the page's date)
    const live = slots.get(ref.id);
    if (live) {
      map.set(ref.id, { at: ref.updatedAt, page: live.page });
      return live.page;
    }
    const known = map.get(ref.id);
    if (known?.at === ref.updatedAt) return known.page;
    const r = await c.store.readPage(c.s.getState().id, ref.id);
    if (!r.ok) return null;
    map.set(ref.id, { at: ref.updatedAt, page: r.page });
    return r.page;
  };
}
