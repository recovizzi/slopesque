// The print check of the whole book (spec F-065b, F-097b): what its binding asks of its pages, informative, never a
// block. A soft book is saddle stitched — sheets folded in four pages each, stapled at the fold —: its interior pages
// a multiple of four (else the pages it lacks, added blank at the end by one gesture: binding.ts `fillSheets`), and not
// too many of them (past `SADDLE_MAX_PAGES`, a printer offers a glued spine instead). A hard book: nothing to say.
import { pagesToFill, SADDLE_MAX_PAGES, SADDLE_PAGES, tooThickToStaple } from '../binding.js';
import type { Book } from '../schema/book.js';

export const BOOK_RULES = ['sheets', 'thick'] as const;
export type BookRule = (typeof BOOK_RULES)[number];

export interface BookAlert {
  rule: BookRule;
  /** What the binding asks, in one French sentence. */
  message: string;
  /** The blank interior pages that fix it (« Ajouter 2 pages »); 0: no fix. */
  fill: number;
}

const plural = (n: number) => (n > 1 ? 's' : '');

/** « Ajouter 2 pages », the fix's button. */
export const fillLabel = (n: number): string => `Ajouter ${n} page${plural(n)}`;

/** The binding's lines of the book, in this order: its sheets, its thickness. */
export function bookAlerts(book: Pick<Book, 'binding' | 'pages'>): BookAlert[] {
  const out: BookAlert[] = [];
  const missing = pagesToFill(book);
  if (missing > 0)
    out.push({
      rule: 'sheets',
      message: `Un livre non relié est agrafé par feuilles de ${SADDLE_PAGES} pages : il manque ${missing} page${plural(missing)} intérieure${plural(missing)}.`,
      fill: missing,
    });
  if (tooThickToStaple(book))
    out.push({
      rule: 'thick',
      message: `Plus de ${SADDLE_MAX_PAGES} pages intérieures : un livre agrafé aussi épais s’imprime mal ; un imprimeur te proposera un dos carré collé.`,
      fill: 0,
    });
  return out;
}
