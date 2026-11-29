// The extension icon's badge (openspec add-unread-badge, « Bulle de l'icône »): how many players' messages a device
// hasn't seen in its room while its panel is closed. Asked by the service worker about once a minute, so it stays
// cheap: limited per IP and per account, the answer cached a few seconds, one indexed query of at most UNREAD_CAP rows,
// counted by the shared rule. It never creates an account, never touches « last seen », never returns a message; a
// room the account isn't a member of counts 0 (nothing told about it).
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, inArray, isNotNull, ne } from 'drizzle-orm';
import { canonicalCode, CODE_MIN_LEN } from '@slopesque/engines';
import { COUNTED_KINDS, LIMITS, UNREAD_CAP, unreadCount, type UnreadQuery } from '@slopesque/shared';
import { AccountsService } from '../accounts/accounts.service.js';
import { CacheService } from '../cache/cache.service.js';
import { ENV, type Env } from '../config/config.module.js';
import { DB, type Db } from '../db/db.module.js';
import { accounts, messages, roomMembers, rooms } from '../db/schema.js';
import { UserError } from '../errors.js';

const CACHE_MS = 20_000; // the same question again within 20 s (two browsers, a retry): the same answer

@Injectable()
export class UnreadService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    private readonly accounts: AccountsService,
    private readonly cache: CacheService,
  ) {}

  async count({ code, room, since }: UnreadQuery, ip: string): Promise<number> {
    const { unread, unreadIp, codeAttempts } = LIMITS;
    if (!(await this.cache.allow(`unread-ip:${ip}`, unreadIp.count, unreadIp.perMs)))
      throw new UserError('Trop de demandes : attends une minute.');
    const me = await this.account(code);
    if (!me) {
      // an unknown code counts as a wrong try, like at the connection: this route tells no more about codes
      if (!(await this.cache.allow(`code:${ip}`, this.env.CODE_ATTEMPTS_PER_MINUTE, codeAttempts.perMs)))
        throw new UserError("Trop d'essais : attends une minute.");
      throw new UserError('Code inconnu.');
    }
    if (!(await this.cache.allow(`unread:${me}`, unread.count, unread.perMs)))
      throw new UserError('Trop de demandes : attends une minute.');
    const key = `unread:${me}:${room}:${since}`,
      cached = await this.cache.get<number>(key);
    if (cached !== null) return cached;
    const n = await this.unread(me, room, since);
    await this.cache.set(key, n, CACHE_MS);
    return n;
  }

  /** The account of a code, never made here (an unknown code is not an account). */
  private async account(code: string) {
    if (canonicalCode(code).length < CODE_MIN_LEN) return null;
    const a = await this.db.query.accounts.findFirst({
      where: eq(accounts.codeHmac, this.accounts.hmac(code)),
      columns: { id: true },
    });
    return a?.id ?? null;
  }

  /** The players' messages after `since` in the room `key`, if `me` is one of its members (up to UNREAD_CAP). The query
   *  narrows by the rule's own kinds and author (messages_room: room, id); the shared rule counts what it found. */
  private async unread(me: string, key: string, since: number) {
    const rows = await this.db
      .select({ id: messages.id, from: messages.authorId, kind: messages.kind })
      .from(messages)
      .innerJoin(rooms, eq(rooms.id, messages.roomId))
      .innerJoin(roomMembers, and(eq(roomMembers.roomId, messages.roomId), eq(roomMembers.accountId, me)))
      .where(
        and(
          eq(rooms.key, key),
          gt(messages.id, since),
          inArray(messages.kind, [...COUNTED_KINDS]),
          isNotNull(messages.authorId),
          ne(messages.authorId, me),
        ),
      )
      .orderBy(messages.id)
      .limit(UNREAD_CAP);
    return unreadCount(rows, me, since);
  }
}
