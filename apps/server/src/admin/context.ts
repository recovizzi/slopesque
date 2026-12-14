// What a command is and what it receives: the parsed command line, the confirmation prompt, the services and the admin log.
import type { INestApplicationContext } from '@nestjs/common';
import type { Db } from '../db/db.module.js';
import type { AccountsService } from '../accounts/accounts.service.js';
import type { RoomStore } from '../rooms/room-store.service.js';

export type Flags = Record<string, string | true>;

export interface Ctx {
  args: string[];
  str: (k: string) => string | undefined;
  /** Whether a flag is given (`--expiring`). */
  has: (k: string) => boolean;
  confirm: (question: string) => Promise<boolean>;
  app: INestApplicationContext;
  db: Db;
  store: RoomStore;
  accts: AccountsService;
  log: (target: string | null, details?: Record<string, unknown>) => PromiseLike<unknown>;
  date: (d: string | Date) => string;
}
/** A command: its arguments and what it does (the help is made of them), and what it runs. */
export interface Command {
  usage: string;
  help: string;
  run: (ctx: Ctx) => Promise<void>;
}
export const command = (usage: string, help: string, run: Command['run']): Command => ({ usage, help, run });
