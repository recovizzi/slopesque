// A book's imported fonts declared in the page (spec T-160): the drawing writes a text in one as `book:<family>` and
// asks the page for its faces (features/draw/editor/fonts/load.ts); each face is declared once, from its asset, before
// a drawing that uses it is rendered, under the family the drawing asks for (`cssFamily`, as the studio declares it).
import type { Book } from '@slopesque/book';
import { cssFamily } from '../page/fonts';
import type { BookStore } from '../storage';

const declared = new Set<string>();

/** The faces of the book's imported fonts added to the page's fonts (each once); a face that does not read is left
 *  out (its texts fall back to the generic font, as a missing bundled font does). */
export async function declareBookFonts(store: Pick<BookStore, 'asset'>, id: string, book: Pick<Book, 'customFonts'>) {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
  for (const f of book.customFonts) {
    const name = `${f.family}|${f.assetId}|${f.weight}|${f.style}`;
    if (declared.has(name)) continue;
    declared.add(name);
    try {
      const blob = await store.asset(id, f.assetId);
      if (!blob) continue;
      const face = new FontFace(cssFamily(f.family), await blob.arrayBuffer(), {
        weight: String(f.weight),
        style: f.style,
      });
      document.fonts.add(await face.load());
    } catch {
      /* unreadable: the generic font */
    }
  }
}
