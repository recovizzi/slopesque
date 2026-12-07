// The propositions' 30 days (openspec: data-retention, add-proposals-app): every hour, those published more than
// RETENTION.proposals ago are deleted with their ratings and picture references (`on delete cascade`) and their chat
// line, as MessageStore does for the messages. Their pictures are freed by the media sweep (nothing references them).
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { HOUR, RETENTION } from '@slopesque/shared';
import { DB, type Db } from '../../db/db.module.js';
import * as store from './proposal-store.js';

@Injectable()
export class ProposalsPurge implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Proposals');
  private timer: NodeJS.Timeout | null = null;

  constructor(@Inject(DB) private readonly db: Db) {}

  onModuleInit() {
    void this.purge();
    this.timer = setInterval(() => void this.purge(), HOUR);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Deletes the propositions published more than 30 days ago (idempotent): the number deleted. */
  async purge() {
    try {
      const n = await store.purgeProposals(this.db, new Date(Date.now() - RETENTION.proposals));
      if (n) this.log.log(`purge : ${n} proposition(s) de plus de 30 jours supprimée(s)`);
      return n;
    } catch (e) {
      this.log.warn(`purge impossible : ${(e as Error).message}`);
      return 0;
    }
  }
}
