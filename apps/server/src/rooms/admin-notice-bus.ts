// What the admin console did, heard by the running server (openspec: admin-console; Postgres LISTEN/NOTIFY): the
// console notifies (`RoomStore.notify`), the running server listens here and hands each notice to whoever registered
// for its type. The core knows no module's notices: each module declares its own by augmenting `ConsoleNotices`
// (`declare module '…/rooms/admin-notice-bus.js' { interface ConsoleNotices { … } }`) and registers its handler in its
// `onModuleInit` — as the activities add their slot to `RoomSlots`.
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type postgres from 'postgres';
import { SQL } from '../db/db.module.js';

export const ADMIN_CHANNEL = 'slopesque_admin';

/** Each notice type and what it carries besides its `type`. */
export interface ConsoleNotices {
  'room-deleted': { key: string };
  'code-reset': { accountId: string };
  'message-removed': { roomId: string; id: number };
  'members-changed': { roomId: string };
}

/** A notice, as it travels in the NOTIFY's JSON. */
export type AdminNotice = { [K in keyof ConsoleNotices]: { type: K } & ConsoleNotices[K] }[keyof ConsoleNotices];

@Injectable()
export class AdminNoticeBus implements OnModuleInit {
  private readonly log = new Logger('Salons');
  private readonly handlers = new Map<string, ((notice: never) => unknown)[]>();

  constructor(@Inject(SQL) private readonly sql: postgres.Sql) {}

  /** `handler` hears each notice of `type`. Read at reception: registering before or after the listening starts
   *  makes no difference. */
  on<K extends keyof ConsoleNotices>(type: K, handler: (notice: { type: K } & ConsoleNotices[K]) => unknown) {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler]);
  }

  async onModuleInit() {
    await this.sql.listen(ADMIN_CHANNEL, payload => {
      let notice: { type?: unknown };
      try {
        notice = JSON.parse(payload) as { type?: unknown };
      } catch {
        return; // malformed
      }
      for (const handler of this.handlers.get(String(notice.type)) ?? []) {
        try {
          void Promise.resolve(handler(notice as never)).catch((e: unknown) => this.failed(notice, e));
        } catch (e) {
          this.failed(notice, e);
        }
      }
    });
  }

  private failed(notice: { type?: unknown }, e: unknown) {
    this.log.warn(`avis « ${String(notice.type)} » de la console : ${(e as Error).message}`);
  }
}
