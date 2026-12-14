// Admin commands: Ma Petite Histoire's published books (add-book-app, « Livres publiés ») — books:list, books:show
// <nom|id> and books:delete <nom|id> (by its address's name or its internal id), books:stats. A book is deleted on
// request, at once: its row, its name free, its files; logged in admin_log.
import { Logger } from '@nestjs/common';
import { and, asc, count, eq, gt, lte, sql, sum } from 'drizzle-orm';
import { DAY } from '@slopesque/shared';
import { BookFiles } from '../books/book-files.js';
import { BookStore, type BookRow } from '../books/book-store.js';
import { BooksConfig } from '../books/books-config.js';
import { BooksStatus } from '../books/books-status.js';
import { accounts, books } from '../db/schema.js';
import { UserError } from '../errors.js';
import { command, type Command, type Ctx } from './context.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONE = 'Aucun livre en ligne sous ce nom.';
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
const ownerName = (name: string | null) => (name === null ? 'un ancien joueur' : name || 'sans pseudo');
const ended = (b: BookRow) => b.expiresAt.getTime() <= Date.now();

async function findBook({ args, app }: Ctx) {
  const key = (args[0] ?? '').trim();
  const b = key ? await app.get(BookStore).find(key) : undefined;
  if (!b) throw new UserError(NONE);
  return b;
}

export const booksCommands: Record<string, Command> = {
  'books:list': command(
    '[--account <uuid>] [--expiring]',
    'les livres publiés : nom, titre, auteur, poids, fin (--expiring : ceux qui finissent dans les 7 jours)',
    async ({ app, db, str, has, date }) => {
      const account = str('account');
      if (account !== undefined && !UUID.test(account))
        throw new UserError('--account : un identifiant de compte (uuid).');
      const now = new Date();
      const rows = await db
        .select({ b: books, owner: accounts.name })
        .from(books)
        .leftJoin(accounts, eq(accounts.id, books.ownerId))
        .where(
          and(
            gt(books.expiresAt, now),
            account ? eq(books.ownerId, account) : undefined,
            has('expiring') ? lte(books.expiresAt, new Date(now.getTime() + 7 * DAY)) : undefined,
          ),
        )
        .orderBy(asc(books.expiresAt));
      const config = app.get(BooksConfig);
      console.log(`${rows.length} livre(s) en ligne`);
      for (const { b, owner } of rows)
        console.log(
          `  ${b.name.padEnd(30)} « ${b.title} »  ${ownerName(owner)} · ${mb(b.bytes)} · jusqu'au ${date(b.expiresAt)}` +
            (config.enabled ? `\n    ${config.url(b.name)}` : ''),
        );
    },
  ),
  'books:show': command('<nom|id>', 'un livre : son adresse, son auteur, ses dates, ses fichiers', async ctx => {
    const b = await findBook(ctx);
    const files = await ctx.app.get(BookStore).files(b.id);
    const kinds = new Map<string, number>();
    for (const f of files) kinds.set(f.kind, (kinds.get(f.kind) ?? 0) + 1);
    console.log(
      [
        `« ${b.title} » (${b.lang}) — ${b.name}${ended(b) ? ' — FINI, supprimé au prochain ménage' : ''}`,
        `  adresse : ${ctx.app.get(BooksConfig).url(b.name)}`,
        `  identifiant : ${b.id}`,
        `  auteur : ${ownerName(b.owner)} (${b.ownerId})`,
        `  publié le ${ctx.date(b.publishedAt)}, en ligne jusqu'au ${ctx.date(b.expiresAt)}`,
        `  ${b.pages} pages, ${mb(b.bytes)}, ${b.files} fichier(s) : ${[...kinds].map(([k, n]) => `${n} ${k}`).join(', ')}`,
        `  construction : ${b.buildHash}`,
      ].join('\n'),
    );
  }),
  'books:delete': command(
    '<nom|id> [--yes]',
    "supprime un livre tout de suite (sur demande) : il n'est plus en ligne, son nom est libre, ses fichiers effacés",
    async ctx => {
      const b = await findBook(ctx);
      if (!(await ctx.confirm(`Supprimer le livre « ${b.title} » (${b.name}, de ${ownerName(b.owner)}) ?`))) {
        console.log('Annulé.');
        return;
      }
      const gone = await ctx.app.get(BookStore).remove(b.id);
      if (!gone) throw new UserError(NONE);
      const freed = await ctx.app
        .get(BookFiles)
        .removeBook(new Logger('Livres'), b.id)
        .catch(() => null);
      await ctx.log(b.name, { book: b.id, owner: b.ownerId, title: b.title });
      console.log(
        freed === null
          ? 'Livre supprimé ; ses fichiers le seront au prochain ménage (stockage injoignable).'
          : `Livre supprimé, ${mb(freed)} libérés.`,
      );
    },
  ),
  'books:stats': command(
    '',
    'nombre de livres en ligne, leur place, ceux qui finissent dans les 7 jours',
    async ({ app, db }) => {
      const now = new Date();
      const [r] = await db
        .select({
          n: count(),
          bytes: sum(books.bytes),
          soon: sql<number>`count(*) filter (where ${books.expiresAt} <= ${new Date(now.getTime() + 7 * DAY).toISOString()}::timestamptz)::int`,
          authors: sql<number>`count(distinct ${books.ownerId})::int`,
        })
        .from(books)
        .where(gt(books.expiresAt, now));
      const config = app.get(BooksConfig);
      console.log(
        [
          `Livres publiés : ${(await app.get(BooksStatus).state()) === 'off' ? 'non configuré : publication désactivée' : 'configuré'}`,
          `En ligne : ${r?.n ?? 0} livre(s) de ${r?.authors ?? 0} auteur(s), ${mb(Number(r?.bytes ?? 0))}`,
          `Finissent dans les 7 jours : ${r?.soon ?? 0}`,
          `Réglages : ${config.lifetimeDays} jours, ${mb(config.maxBytes)} par livre, ${config.bookLimit} livres par compte`,
        ].join('\n'),
      );
    },
  ),
};
