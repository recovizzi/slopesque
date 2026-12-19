// Slopesque's link previews of a book's address (book-publish « Les aperçus de Slopesque suivent le livre »): an
// address that stops leading to its book loses what the server kept of it — the previews kept in Redis
// (`link-preview:<address>`, every form of the address: with or without its last slash, an anchor, a query, a path
// below it) and the preview of every chat message whose preview leads to it (PreviewDrops), in every room. BookFollow
// calls it, and tells the rooms being played. A book published again under its own name only loses the Redis key (the
// next message reads the new page). Never fails what called it: a failure is logged.
import { Injectable, Logger } from '@nestjs/common';
import { CacheService } from '../cache/cache.service.js';
import { LINK_PREVIEW_KEY } from '../external/preview.service.js';
import { PreviewDrops } from '../messages/preview-drops.js';
import { BooksConfig } from './books-config.js';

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
  ) {}

  /** These names' addresses lead to their books no more: their previews forgotten everywhere in Slopesque. The
   *  messages that lost theirs, by room. */
  async forget(names: readonly string[]): Promise<Map<string, number[]>> {
    const leads = this.leadsTo(names);
    if (!leads) return new Map();
    await this.forgetKept(names, leads);
    try {
      return await this.drops.drop(new URL(this.config.origin!).hostname, leads);
    } catch (e) {
      this.log.warn(`aperçus de ${said(names)} non retirés du chat : ${(e as Error).message}`);
      return new Map();
    }
  }

  /** The previews kept in Redis of this name's address only (a version put online under it: the messages already
   *  sent keep theirs when it was this book's already). */
  async forgetOwn(name: string): Promise<void> {
    const leads = this.leadsTo([name]);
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

export const said = (names: readonly string[]) =>
  names.length === 1 ? `« ${names[0]} »` : `${names.length} livres (${names.join(', ')})`;
