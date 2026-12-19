// Ma Petite Histoire's published books (add-book-app, book-publish): the intents that check a name, give an upload
// ticket, list, extend and unpublish my books online, and share one into the room's chat (its card); what the upload's
// HTTP routes answer; what `hello` says of the publication; the server's texts the panel shows as they are. The book's
// files go over HTTP (`X-Ticket`), never the WebSocket (64 KB at most): the manifest first, one file per request, then
// the commit.
import { z } from 'zod';
import { MINUTE } from '../constants.js';
import { uuid } from './common.js';
import type { Ack } from './intents.js';

/** The upload's limits (T-184, T-193, T-196). A book's weight and the books per account are the server's
 *  configuration, said in `hello.books`. */
export const BOOK_UPLOAD = {
  manifestBytes: 2 * 1024 * 1024,
  fileBytes: 10 * 1024 * 1024,
  /** A ticket is valid this long, for one book and one account. */
  ticketMs: 15 * MINUTE,
  /** The most files a book references (textures, sounds). */
  maxFiles: 1000,
  /** A texture's side at most, in pixels. */
  maxSide: 4096,
} as const;

/** What `hello` says when the server publishes books (null: it does not): their origin, how long a book stays online,
 *  its weight at most and the books online per account. The panel writes none of these values itself. */
export interface BookHosting {
  origin: string;
  lifetimeDays: number;
  maxBytes: number;
  bookLimit: number;
}

/** Why a name cannot be taken: too short (not reserved), too long, nothing left once folded, a name the site keeps, or
 *  a book online has it. */
export type BookNameReason = 'short' | 'long' | 'invalid' | 'reserved' | 'taken';
/** A name checked: folded as the server stores it, and free (my own book online's name is free for it). */
export type BookNameCheck = { ok: true; name: string } | { ok: false; name: string; reason: BookNameReason };

/** An upload ticket: for this book (its id drawn by the server at the first ticket, kept by the project) and this
 *  name; `url`: where the HTTP routes are. A name that cannot be taken is said as `book:check-name` says it. */
export type BookTicket =
  | { ok: true; ticket: string; bookId: string; name: string; url: string }
  | { ok: false; name: string; reason: BookNameReason };

/** A book of mine online, as « Mes livres en ligne » lists it. Instants in milliseconds. */
export interface BookOnline {
  bookId: string;
  name: string;
  title: string;
  url: string;
  bytes: number;
  publishedAt: number;
  expiresAt: number;
  buildHash: string;
}

/** A book's card in the chat (a message of kind `book`, sent by « Envoyer le lien dans le chat »): written by the
 *  server alone from the book online, and kept right by it — « Prolonger » moves `until`, a republication under the
 *  same name brings its new title, author, pages and cover, and every way its address stops leading to it (withdrawn,
 *  ended, deleted, its name left for another) turns it `offline`, its cover then null. The panel also shows it offline
 *  once `until` has passed by the server's clock. The book's internal id is never in it. */
export interface BookCardView {
  /** Its public address. */
  url: string;
  title: string;
  author: string;
  /** Its interior pages, as the studio counts them (covers and endpapers left out). */
  pageCount: number;
  /** Its cover's thumbnail on the books' host, versioned with the published version; null once offline. */
  cover: string | null;
  /** When it goes offline (ms, the server's clock). */
  until: number;
  offline: boolean;
}
/** A book message's `data`: its card. */
export interface BookMessageData {
  book: BookCardView;
}

const bookName = z.string().max(200);

export const booksIntents = {
  /** While the name is typed (30 a minute): folded, and free for this book (null: never published). */
  'book:check-name': z.object({ name: bookName, bookId: uuid.nullable() }),
  /** A ticket for an upload: the book if this account published it before, the name, the weight announced and the
   *  number of files. */
  'book:get-ticket': z.object({
    bookId: uuid.nullable(),
    name: bookName,
    bytes: z.number().int().positive(),
    fileCount: z.number().int().positive(),
  }),
  /** My books online. */
  'book:list': z.object({}),
  /** « Prolonger » : online again for the whole duration from now, the same name, nothing sent. */
  'book:extend': z.object({ bookId: uuid }),
  /** « Retirer… » : offline at once, its files deleted, its name free. */
  'book:unpublish': z.object({ bookId: uuid }),
  /** « Envoyer le lien dans le chat » : my book online, its card sent to my room's chat as my message (the server
   *  writes the card: BookCardView). */
  'book:send': z.object({ bookId: uuid }),
} as const;

export interface BooksResults {
  'book:check-name': BookNameCheck;
  'book:get-ticket': BookTicket;
  'book:list': BookOnline[];
  'book:extend': BookOnline;
  'book:unpublish': null;
  'book:send': null;
}

/** PUT …/manifest: the fingerprints (SHA-256) the server does not have yet for this book. */
export type BookManifestResult = Ack<{ missing: string[] }>;
/** PUT …/files/:sha256. */
export type BookFileResult = Ack<null>;
/** POST …/commit: the book online; or its name taken meanwhile (the files wait for another name); or files still
 *  missing (sent again, then the commit again). */
export type BookCommitResult = Ack<BookOnline | { reason: 'taken' } | { reason: 'missing'; missing: string[] }>;

/** The server's refusals the panel shows as they are (F-145d, T-192). */
export const BOOK_ERRORS = {
  off: 'Ce serveur ne publie pas de livres. Tu peux toujours les télécharger.',
  unavailable: 'Publication indisponible pour le moment.',
  full: 'Le serveur est plein pour le moment. Tu peux toujours télécharger ton livre.',
  rights: "Pour publier, ton compte doit être membre d'un salon.",
  taken: "Ce nom vient d'être pris : choisis-en un autre.",
  tooNew: "Le serveur n'est pas encore à jour pour publier ce livre.",
  tooOld: "Mets l'extension à jour.",
  ticket: 'Envoi expiré : réessaie.',
  owner: 'Ce livre a été publié par un autre compte : publie-le sous un nouveau nom.',
  offline: "Ce livre n'est plus en ligne : publie-le de nouveau.",
  busy: 'Doucement : trop de publications, réessaie dans une heure.',
  names: 'Doucement : trop de vérifications, attends une minute.',
  notMine: "Ce livre n'est pas le tien.",
} as const;

/** « Tu as déjà 5 livres en ligne… » (the account's quota). */
export const bookQuotaError = (limit: number) =>
  `Tu as déjà ${limit} livres en ligne : retires-en un, ou attends qu'il expire.`;
/** « 72 Mo, 60 au plus… » (a book too heavy): megabytes of 1024 × 1024 bytes, rounded up. */
export const bookWeightError = (bytes: number, maxBytes: number) =>
  `${Math.ceil(bytes / 1024 / 1024)} Mo, ${Math.round(maxBytes / 1024 / 1024)} au plus : baisse la définition des textures ou des sons.`;
