// Slopesque's previews follow the book (book-publish « Les aperçus de Slopesque suivent le livre »): a book's address
// that stops leading to it — withdrawn, ended and swept, its expired name taken by another book, left for another
// name, deleted by the console or with its account — loses what the server kept of it: the previews kept in Redis
// (`link-preview:<address>`, every form of the address: with or without its last slash, an anchor, a query, a path
// below it) and the preview of every chat message whose preview leads to it (PreviewDrops), in every room; the rooms
// being played are told through the console's notices, heard by the running server (BookPreviewsLive) — the same way
// whether the server or the console did it. A book published again under its own name only loses the Redis key (the
// next message reads the new page). Never fails what called it: a failure is logged.
import { Injectable, Logger } from '@nestjs/common';
import { CacheService } from '../cache/cache.service.js';
import { LINK_PREVIEW_KEY } from '../external/preview.service.js';
import { PreviewDrops } from '../messages/preview-drops.js';
import { RoomStore } from '../rooms/room-store.service.js';
import { BooksConfig } from './books-config.js';

declare module '../rooms/admin-notice-bus.js' {
  interface ConsoleNotices {
    /** These messages of a room lost the preview of a book gone: the room being played gets them again. */
    'book-previews-gone': { roomId: string; ids: number[] };
  }
}

/** How many message ids one notice carries (a NOTIFY's payload stays far below its 8000 bytes). */
const NOTICE_IDS = 300;

/** The book's name an address leads to on the books' host (`host`, as BooksConfig has it), or null: http(s), that
 *  host (any case), and the first segment of its path — `/<name>`, `/<name>/`, `/<name>/og.jpg`, with a query or an
 *  anchor. Exact, as the books' host routes it: `pipo` is not `pipo-2`, nor `PIPO`. */
export function bookNameIn(address: string, host: string): string | null {
  let u: URL;
  try {
    u = new URL(address);
  } catch {
    return null;
  }
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.host.toLowerCase() !== host) return null;
  return u.pathname.split('/')[1] || null;
}

@Injectable()
export class BookPreviews {
  private readonly log = new Logger('Livres');

  constructor(
    private readonly config: BooksConfig,
    private readonly cache: CacheService,
    private readonly drops: PreviewDrops,
    private readonly rooms: RoomStore,
  ) {}

  /** These names' addresses lead to their books no more: their previews forgotten everywhere in Slopesque. How many
   *  messages lost theirs. */
  async forget(names: readonly string[]): Promise<number> {
    const leads = this.leadsTo(names);
    if (!leads) return 0;
    await this.forgetKept(names, leads);
    const what = `aperçus de ${said(names)}`;
    let gone: Map<string, number[]>;
    try {
      gone = await this.drops.drop(new URL(this.config.origin!).hostname, leads);
    } catch (e) {
      this.log.warn(`${what} non retirés du chat : ${(e as Error).message}`);
      return 0;
    }
    let n = 0;
    for (const [roomId, ids] of gone) {
      n += ids.length;
      for (let i = 0; i < ids.length; i += NOTICE_IDS)
        await this.rooms
          .notify({ type: 'book-previews-gone', roomId, ids: ids.slice(i, i + NOTICE_IDS) })
          .catch((e: unknown) => this.log.warn(`${what} : salon ${roomId} non prévenu (${(e as Error).message})`));
    }
    if (n) this.log.log(`${what} retirés de ${n} message(s) du chat`);
    return n;
  }

  /** A version put online under `name`; `gone`, the names it took from their books or left (BookStore.commit). Its
   *  own address only loses the preview kept of it (the next message reads the new page; the messages already sent
   *  keep theirs when it was this book's already). */
  async published(name: string, gone: readonly string[]): Promise<void> {
    await this.forget(gone);
    const leads = gone.includes(name) ? null : this.leadsTo([name]);
    if (leads) await this.forgetKept([name], leads);
  }

  /** Whether an address leads to one of these names (null: no books on this server, or no name). */
  private leadsTo(names: readonly string[]) {
    const host = this.config.host;
    if (host === null || !names.length) return null;
    const set = new Set(names);
    return (address: string) => {
      const name = bookNameIn(address, host);
      return name !== null && set.has(name);
    };
  }

  private async forgetKept(names: readonly string[], leads: (address: string) => boolean) {
    try {
      await this.cache.drop(LINK_PREVIEW_KEY, leads);
    } catch (e) {
      this.log.warn(`aperçus gardés de ${said(names)} non effacés : ${(e as Error).message}`);
    }
  }
}

const said = (names: readonly string[]) =>
  names.length === 1 ? `« ${names[0]} »` : `${names.length} livres (${names.join(', ')})`;
