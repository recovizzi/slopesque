// What the studio tells the render pipeline (spec F-102): each page whose drawing changed — in its editor, by a
// background, a fix, an undo — with the pictures it brings, so that the preview renders that page alone again, before
// the page is even written. A page read from the store is no change (the pipeline reads the same). The book's skeleton
// is the preview's to give (its `book`).
import type { BookRenders } from '../../render';
import type { StudioStore } from './types';

/** The studio's changed pages given to `renders` until the function returned is called. */
export function feedRenders(s: StudioStore, renders: Pick<BookRenders, 'edited'>): () => void {
  return s.subscribe((now, was) => {
    if (now.slots === was.slots) return;
    for (const [id, slot] of now.slots) {
      const before = was.slots.get(id);
      if (before && before.page.draw !== slot.page.draw) renders.edited(slot.page, slot.blobs);
    }
  });
}
