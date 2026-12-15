// How the server publishes books (`hello.books`: its books' origin, how long a book stays online, its weight at most,
// the books per account — never written in the extension, T-188) and why « Publier en ligne » cannot be chosen now
// (F-145d, rule 5): no connection, no account, a server that publishes none. Those grey the output's row; the reasons
// only the publication knows (the account's quota, the book's weight, the server's refusals at the ticket) are said
// inside the output, where « Mes livres en ligne » stays at hand.
import type { Book } from '@slopesque/book';
import { BOOK_ERRORS, type BookHosting, type BookOnline } from '@slopesque/shared';
import { useStore } from '../../../app/store';

export const NO_SERVER = 'Pas de connexion au serveur. Tu peux toujours télécharger ton livre.';
export const NO_ACCOUNT = 'Connecte-toi à Slopesque pour publier. Tu peux toujours télécharger ton livre.';

export interface PublishSide {
  conn: string;
  signedIn: boolean;
  hosting: BookHosting | null;
}

/** Why the publication cannot be opened now; null: it can. */
export function publishReason(s: PublishSide): string | null {
  if (s.conn !== 'ok') return NO_SERVER;
  if (!s.signedIn) return NO_ACCOUNT;
  if (!s.hosting) return BOOK_ERRORS.off;
  return null;
}

/** The server's publication (null: it publishes none, or not said yet). */
export const useBookHosting = () => useStore(s => s.books);

/** Why the publication's row is greyed (its reason under it); null: it can be chosen. */
export function usePublishReason(): string | null {
  const conn = useStore(s => s.conn);
  const signedIn = useStore(s => s.account !== null);
  const hosting = useStore(s => s.books);
  return publishReason({ conn, signedIn, hosting });
}

/** The publication's line of help: « Un lien à partager, en ligne 30 jours. ». */
export const publishHelp = (h: BookHosting | null) =>
  h ? `Un lien à partager, en ligne ${h.lifetimeDays} jours.` : 'Un lien à partager, en ligne pour un temps.';

export const usePublishHelp = () => publishHelp(useBookHosting());

/** The books' domain as the author reads it (`livres.example.org`); null when the server publishes none. */
export const booksDomain = (h: BookHosting | null) => (h ? new URL(h.origin).host : null);

/** A server instant (ms) on this device's clock (`clockSkew`: the server's time − mine). */
export const localTime = (serverMs: number) => serverMs - useStore.getState().clockSkew;

const iso = (ms: number) => new Date(ms).toISOString();

/** The book's record of its copy online, from what the server says (its instants on this device's clock); published
 *  no earlier than the book's last change it carries (`builtAt`): never « modifié depuis » by a clock's skew. */
export function publishRecord(online: BookOnline, builtAt: string): NonNullable<Book['publish']> {
  return {
    bookId: online.bookId,
    name: online.name,
    lastAt: iso(Math.max(localTime(online.publishedAt), Date.parse(builtAt))),
    lastBuildHash: online.buildHash,
    expiresAt: iso(localTime(online.expiresAt)),
  };
}
