// The data's retention (openspec: data-retention, add-proposals-app): one pass deletes, in this order, the messages
// older than 30 days, the propositions published more than 30 days ago (their ratings, picture references and chat
// line with them), then the pictures nothing uses any more or expired — those the purges just freed included —, then
// the published books ended and the books' files no book references (add-book-app). The
// server runs it every hour (Upkeep); the console's `purge:run` runs the same pass, and says what it deleted.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { RETENTION } from '@slopesque/shared';
import { purgeProposals } from '../activities/proposals/proposal-store.js';
import { BookSweep } from '../books/book-sweep.js';
import { DB, type Db } from '../db/db.module.js';
import { MediaService } from '../media/media.service.js';
import { MessageStore } from '../messages/message-store.service.js';

/** What a pass deleted. */
export interface Purged {
  messages: number;
  proposals: number;
  pictures: number;
  /** The published books ended, deleted with their files. */
  books: number;
  /** The bytes the books' step freed (the books ended, the files no book references). */
  bookBytes: number;
}

@Injectable()
export class Retention {
  private readonly log = new Logger('Retention');
  private running: Promise<Purged> | null = null;

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly messages: MessageStore,
    private readonly media: MediaService,
    private readonly books: BookSweep,
  ) {}

  /** One pass (idempotent; a step that fails is logged and counts 0). A pass asked while one runs is that pass: its
   *  counts are the ones that pass found, never the 0 a second, overlapping pass would. */
  run(): Promise<Purged> {
    return (this.running ??= this.pass().finally(() => (this.running = null)));
  }

  private async pass(): Promise<Purged> {
    const messages = await this.messages.purge();
    const proposals = await this.proposals();
    const pictures = await this.media.sweep();
    const books = await this.books.run();
    return { messages, proposals, pictures, books: books.books, bookBytes: books.bytes };
  }

  private async proposals() {
    try {
      const n = await purgeProposals(this.db, new Date(Date.now() - RETENTION.proposals));
      if (n) this.log.log(`purge : ${n} proposition(s) de plus de 30 jours supprimée(s)`);
      return n;
    } catch (e) {
      this.log.warn(`purge des propositions impossible : ${(e as Error).message}`);
      return 0;
    }
  }
}
