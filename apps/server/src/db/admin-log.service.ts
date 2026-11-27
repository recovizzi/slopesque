// The only writer of admin_log (openspec: admin-console): the console's commands and the running server's own
// admin-relevant events (a renewed code) both write through it. Never a user code.
import { Inject, Injectable } from '@nestjs/common';
import { DB, type Db } from './db.module.js';
import { adminLog } from './schema.js';

@Injectable()
export class AdminLog {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** One line; `into` is the transaction it belongs to, when there is one. */
  write(command: string, target: string | null, details?: Record<string, unknown>, into: Pick<Db, 'insert'> = this.db) {
    return into.insert(adminLog).values({ command, target, details });
  }
}
