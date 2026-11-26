// What a command receives: the parsed command line, the confirmation prompt, the services and the admin log.
import type { INestApplicationContext } from '@nestjs/common';
import type { Db } from '../db/db.module.js';
import type { AccountsService } from '../accounts/accounts.service.js';
import type { RoomsService } from '../rooms/rooms.service.js';

export type Flags = Record<string, string | true>;

export interface Ctx {
  args: string[];
  str: (k: string) => string | undefined;
  confirm: (question: string) => Promise<boolean>;
  app: INestApplicationContext;
  db: Db;
  rooms: RoomsService;
  accts: AccountsService;
  log: (target: string | null, details?: Record<string, unknown>) => PromiseLike<unknown>;
  date: (d: string | Date) => string;
}
export type Command = (ctx: Ctx) => Promise<void>;
