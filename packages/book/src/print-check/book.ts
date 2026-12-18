// The print check of the whole book (spec F-065b, F-097b): what its binding asks of its pages to be printed — advice
// for the printer's path only, ignorable, never a block, never said while editing. A stapled book (saddle stitched:
// signatures, a sheet folded into four pages each, stapled at the fold): its interior pages a multiple of four (else
// the pages it lacks, added blank at the end by one gesture: binding.ts `fillSheets`), and not too many of them (past
// `SADDLE_MAX_PAGES`, « Dos carré collé » instead, one gesture). A perfect bound book: not too few of them (under
// `PERFECT_MIN_PAGES` its spine is too thin to glue well; stapled instead, one gesture). A hard book: nothing to say.
// Each line keyed by its rule and the interior pages it measured, marked « Contrôlé » when the book checked that key.
import { pagesToFill, SADDLE_MAX_PAGES, SIGNATURE_PAGES, tooThickToStaple } from '../binding.js';
import { isSoft, isStapled, PERFECT_MIN_PAGES } from '../geometry.js';
import { interiorOf } from '../book-rules.js';
import type { Book } from '../schema/book.js';
import type { Binding } from '../schema/format.js';
import { bookAlertKey } from './keys.js';

/** The rules of the book's lines (the key of a line: keys.ts). */
type BookRule = 'sheets' | 'thick' | 'thin';

export interface BookAlert {
  /** This line: its rule and the interior pages it measured (keys.ts). */
  key: string;
  /** Marked « Contrôlé » (its key in the book's `checked`): listed, never counted. */
  checked: boolean;
  rule: BookRule;
  /** What the binding asks, in one French sentence. */
  message: string;
  /** The blank interior pages that fix it (« Ajouter 2 pages »); 0: not this fix. */
  fill: number;
  /** The binding that fixes it (« Passer en dos carré collé »); null: not this fix. */
  rebind: Binding | null;
}

const plural = (n: number) => (n > 1 ? 's' : '');

/** « Ajouter 2 pages », the fix's button. */
export const fillLabel = (n: number): string => `Ajouter ${n} page${plural(n)}`;

/** « Passer en dos carré collé », the other fix's button. */
export const rebindLabel = (b: Binding): string =>
  b.kind === 'perfectbound' ? 'Passer en dos carré collé' : 'Passer en non relié (agrafé)';

/** The finish a soft binding keeps from this one: a soft binding's own, kept when it changes to the other soft one. */
const softFinish = (b: Binding) => (b.kind === 'hardcover' ? 'print' : b.finish);

/** The binding's lines of the book, in this order: its sheets, its thickness; those the book checked marked so. */
export function bookAlerts(book: Pick<Book, 'binding' | 'pages' | 'checked'>): BookAlert[] {
  const out: Omit<BookAlert, 'key' | 'checked'>[] = [];
  const missing = pagesToFill(book);
  if (missing > 0)
    out.push({
      rule: 'sheets',
      message: `Pour l’imprimer, un livre agrafé se plie par feuilles de ${SIGNATURE_PAGES} pages : il manque ${missing} page${plural(missing)} intérieure${plural(missing)} (sinon, l’imprimeur ajoute des pages blanches).`,
      fill: missing,
      rebind: null,
    });
  if (tooThickToStaple(book))
    out.push({
      rule: 'thick',
      message: `Plus de ${SADDLE_MAX_PAGES} pages intérieures : un livre agrafé aussi épais s’imprime mal ; choisis plutôt « Dos carré collé ».`,
      fill: 0,
      rebind: { kind: 'perfectbound', finish: softFinish(book.binding) },
    });
  const interior = interiorOf(book.pages).length;
  if (isSoft(book) && !isStapled(book) && interior < PERFECT_MIN_PAGES)
    out.push({
      rule: 'thin',
      message: `Moins de ${PERFECT_MIN_PAGES} pages intérieures : un dos carré collé aussi fin tient mal ; un livre agrafé lui convient mieux.`,
      fill: 0,
      rebind: { kind: 'softcover', finish: softFinish(book.binding) },
    });
  return out.map(a => {
    const key = bookAlertKey(a.rule, interior);
    return { ...a, key, checked: book.checked.includes(key) };
  });
}
