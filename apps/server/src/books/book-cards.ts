// A book's cards in the chat (book-publish « La carte d'un livre dans le chat »): a message of kind `book` its author
// sends from the publication, whose data the server writes alone from the book online (bookCard) and keeps right —
// the book online again under the same name brings its new card (title, author, pages, cover, end), and an address
// that no longer leads to its book turns the cards sent under it offline, their cover gone. A card is found by the
// book's internal id and the name it was sent under, both kept in the message and never shown (cardView). Each message
// changed is marked rewritten (a device that kept it gets it again at its next join, rewritten.ts) and given back by
// room, so that the rooms being played can be sent it (BookFollow).
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { MessageView } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { messages } from '../db/schema.js';
import { MessageStore } from '../messages/message-store.service.js';
import type { BookRow, GoneBook } from './book-store.js';
import { bookCard, cardView } from './book-view.js';
import { BooksConfig } from './books-config.js';

/** How many books one statement turns offline. */
const BATCH = 500;
const card = sql`${messages.data}->'book'`;
/** A card's book and name, as one key (`<id>/<name>`: a name never holds a slash). */
const cardKey = sql<string>`(${card}->>'id') || '/' || (${card}->>'name')`;
const keyOf = (b: GoneBook) => `${b.id}/${b.name}`;
const isBook = eq(messages.kind, 'book');
const online = sql`(${card}->>'offline')::boolean is not true`;

@Injectable()
export class BookCards implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly chat: MessageStore,
    private readonly config: BooksConfig,
  ) {}

  onModuleInit() {
    this.chat.showKind('book', kept => (kept.book ? { book: cardView(kept.book) } : {}));
  }

  /** My book online, its card sent to the room's chat as my message (its text, the book's title): its view. */
  send(roomId: string, authorId: string, book: BookRow): Promise<MessageView> {
    const data = { book: bookCard(this.config, book) };
    return this.chat.send({ roomId, authorId, text: book.title, kind: 'book', data });
  }

  /** These addresses lead to their books no more: the cards sent under them offline, without their cover. */
  async offline(gone: readonly GoneBook[]): Promise<Map<string, number[]>> {
    const byRoom = new Map<string, number[]>();
    const now = new Date();
    for (let i = 0; i < gone.length; i += BATCH) {
      const keys = gone.slice(i, i + BATCH).map(keyOf);
      const changed = await this.db
        .update(messages)
        .set({
          data: sql`jsonb_set(${messages.data}, '{book}', ${card} || '{"offline": true, "cover": null}'::jsonb)`,
          rewrittenAt: now,
        })
        .where(and(isBook, online, inArray(cardKey, keys)))
        .returning({ id: messages.id, roomId: messages.roomId });
      add(byRoom, changed);
    }
    return byRoom;
  }

  /** The book online under its name now (published again, extended): the cards sent under that name, still online,
   *  take its new card. */
  async follow(book: BookRow): Promise<Map<string, number[]>> {
    const next = bookCard(this.config, book);
    const changed = await this.db
      .update(messages)
      .set({
        data: sql`jsonb_set(${messages.data}, '{book}', ${JSON.stringify(next)}::jsonb)`,
        rewrittenAt: new Date(),
      })
      .where(
        and(isBook, online, eq(cardKey, keyOf(book)), sql`${card} is distinct from ${JSON.stringify(next)}::jsonb`),
      )
      .returning({ id: messages.id, roomId: messages.roomId });
    return add(new Map(), changed);
  }
}

function add(byRoom: Map<string, number[]>, changed: { id: number; roomId: string }[]) {
  for (const m of changed) byRoom.set(m.roomId, [...(byRoom.get(m.roomId) ?? []), m.id]);
  return byRoom;
}
