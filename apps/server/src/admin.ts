// The admin's console (openspec: admin-console): `pnpm admin <commande>` in development, `admin <commande>` in the
// production container. No HTTP route, no panel. Destructive commands ask for confirmation (or --yes); every command
// is written in admin_log, never with a user code. The running server hears the changes (LISTEN/NOTIFY).
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConsoleModule } from './console.module.js';
import { DB, type Db } from './db/db.module.js';
import { AdminLog } from './db/admin-log.service.js';
import { AccountsService } from './accounts/accounts.service.js';
import { RoomStore } from './rooms/room-store.service.js';
import { UserError } from './errors.js';
import { accountCommands } from './admin/accounts.js';
import { booksCommands } from './admin/books.js';
import { confirm, parseArgs } from './admin/args.js';
import { decksCommands } from './admin/decks.js';
import type { Command } from './admin/context.js';
import { moderationCommands } from './admin/moderation.js';
import { opsCommands } from './admin/ops.js';
import { proposalsCommands } from './admin/proposals.js';
import { roomCommands } from './admin/rooms.js';

const COMMANDS: Record<string, Command> = {
  ...roomCommands,
  ...accountCommands,
  ...moderationCommands,
  ...decksCommands,
  ...proposalsCommands,
  ...booksCommands,
  ...opsCommands,
};

const { command, flags, args, str } = parseArgs(process.argv.slice(2));

const run = command && Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : undefined;

if (!run || flags.help) {
  if (command && command !== 'help' && !run) console.error(`Commande inconnue : ${command}\n`);
  console.log(
    `Usage : admin <commande> [options]\n\n${Object.entries(COMMANDS)
      .map(([c, { usage, help }]) => `  ${c} ${usage}\n      ${help}`)
      .join('\n')}`,
  );
  process.exit(command && command !== 'help' && !flags.help ? 1 : 0);
}

Logger.overrideLogger(['error']);
const app = await NestFactory.createApplicationContext(ConsoleModule, { logger: ['error'] });
const db = app.get<Db>(DB),
  store = app.get(RoomStore),
  accts = app.get(AccountsService),
  adminLog = app.get(AdminLog);
const log = (target: string | null, details?: Record<string, unknown>) => adminLog.write(command, target, details);
const date = (d: string | Date) => new Date(d).toLocaleString('fr-FR');
let code = 0;

try {
  await run.run({ args, str, has: k => k in flags, confirm: q => confirm(flags, q), app, db, store, accts, log, date });
} catch (e) {
  code = 1;
  console.error(e instanceof UserError ? e.message : `Erreur : ${(e as Error).message}`);
}
await app.close();
process.exit(code);
