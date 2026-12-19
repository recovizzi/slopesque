// What Slopesque shows of a book follows it (book-publish « Les aperçus de Slopesque suivent le livre », « La carte
// d'un livre dans le chat »), from every place a book changes — the server's intents and upload, the hourly sweep, the
// console: an address that stops leading to its book (withdrawn, ended and swept, its expired name taken by another
// book, left for another name, deleted by the console or with its account) loses its link previews (BookPreviews) and
// turns its cards offline (BookCards); a version put online under its name, or its end moved by « Prolonger », updates
// its cards. The rooms being played are told through the console's notices, heard by the running server
// (BookFollowLive) — the same way whether the server or the console did it. Never fails what called it: a failure is
// logged.
import { Injectable, Logger } from '@nestjs/common';
import { RoomStore } from '../rooms/room-store.service.js';
import { BookCards } from './book-cards.js';
import { BookPreviews, said } from './book-previews.js';
import type { BookRow, GoneBook } from './book-store.js';

declare module '../rooms/admin-notice-bus.js' {
  interface ConsoleNotices {
    /** These messages of a room changed for a book (a preview gone, a card updated or offline): the room being played
     *  gets them again. */
    'book-messages-changed': { roomId: string; ids: number[] };
  }
}

/** How many message ids one notice carries (a NOTIFY's payload stays far below its 8000 bytes). */
const NOTICE_IDS = 300;

/** What a book gone took from the chat: the messages that lost a preview, the cards turned offline. */
export interface BookGoneCounts {
  previews: number;
  cards: number;
}

@Injectable()
export class BookFollow {
  private readonly log = new Logger('Livres');

  constructor(
    private readonly previews: BookPreviews,
    private readonly cards: BookCards,
    private readonly rooms: RoomStore,
  ) {}

  /** These addresses lead to their books no more. */
  async gone(books: readonly GoneBook[]): Promise<BookGoneCounts> {
    if (!books.length) return { previews: 0, cards: 0 };
    const names = books.map(b => b.name);
    const previews = await this.previews.forget(names);
    const cards = await this.safely(`cartes de ${said(names)}`, () => this.cards.offline(books));
    await this.tell(said(names), previews, cards);
    const counts = { previews: count(previews), cards: count(cards) };
    if (counts.previews) this.log.log(`aperçus de ${said(names)} retirés de ${counts.previews} message(s) du chat`);
    if (counts.cards) this.log.log(`${counts.cards} carte(s) de ${said(names)} hors ligne dans le chat`);
    return counts;
  }

  /** A version put online under `book.name`; `gone`, the addresses it took from their books or left (BookStore.commit). */
  async published(book: BookRow, gone: readonly GoneBook[]): Promise<void> {
    await this.gone(gone);
    if (!gone.some(g => g.name === book.name)) await this.previews.forgetOwn(book.name);
    await this.updated(book);
  }

  /** The book's end moved (« Prolonger »), or a version put online under its name: its cards follow. */
  async updated(book: BookRow): Promise<void> {
    const what = `cartes de « ${book.name} »`;
    await this.tell(what, await this.safely(what, () => this.cards.follow(book)));
  }

  private async safely(what: string, run: () => Promise<Map<string, number[]>>) {
    try {
      return await run();
    } catch (e) {
      this.log.warn(`${what} non mises à jour dans le chat : ${(e as Error).message}`);
      return new Map<string, number[]>();
    }
  }

  /** The rooms whose messages changed told (the running server sends them to the rooms being played). */
  private async tell(what: string, ...changes: Map<string, number[]>[]) {
    const byRoom = new Map<string, Set<number>>();
    for (const change of changes)
      for (const [roomId, ids] of change) byRoom.set(roomId, new Set([...(byRoom.get(roomId) ?? []), ...ids]));
    for (const [roomId, set] of byRoom) {
      const ids = [...set].sort((a, b) => a - b);
      for (let i = 0; i < ids.length; i += NOTICE_IDS)
        await this.rooms
          .notify({ type: 'book-messages-changed', roomId, ids: ids.slice(i, i + NOTICE_IDS) })
          .catch((e: unknown) => this.log.warn(`${what} : salon ${roomId} non prévenu (${(e as Error).message})`));
    }
  }
}

const count = (byRoom: Map<string, number[]>) => [...byRoom.values()].reduce((n, ids) => n + ids.length, 0);
