// Admin commands: Ma Petite Histoire's published books (add-book-app, « Livres publiés ») — books:list, books:show
// <nom|id> and books:delete <nom|id> (by its address's name or its internal id), books:stats. A book is deleted on
// request, at once: its row, its name free, Slopesque's previews of its address and its cards in the chat (the rooms
// being played see them go), its files; logged in admin_log. A book's pages are said twice: its interior pages as the
// studio counts them, and its page pictures (covers included).
import { Logger } from '@nestjs/common';
import { DAY } from '@slopesque/shared';
import { BookFiles } from '../books/book-files.js';
import { BookFollow } from '../books/book-follow.js';
import { BookStore, type BookRow } from '../books/book-store.js';
import { BooksConfig } from '../books/books-config.js';
import { booksStateLine, BooksStatus } from '../books/books-status.js';
import { UserError } from '../errors.js';
import { command, type Command, type Ctx } from './context.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NONE = 'Aucun livre en ligne sous ce nom.';
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
const ownerName = (name: string) => name || 'sans pseudo';
const ended = (b: BookRow) => b.expiresAt.getTime() <= Date.now();
/** « 24 pages, 28 images de page ». */
const pages = (b: BookRow) => `${b.interiorPages} pages, ${b.pages} images de page`;

async function findBook({ args, app }: Ctx) {
  const key = (args[0] ?? '').trim();
  const b = key ? await app.get(BookStore).find(key) : undefined;
  if (!b) throw new UserError(NONE);
  return b;
}

export const booksCommands: Record<string, Command> = {
  'books:list': command(
    '[--account <uuid>] [--expiring]',
    'les livres publiés : nom, titre, auteur, pages, poids, dates de publication et de fin (--expiring : ceux qui finissent dans les 7 jours)',
    async ({ app, str, has, date }) => {
      const account = str('account');
      if (account !== undefined && !UUID.test(account))
        throw new UserError('--account : un identifiant de compte (uuid).');
      const rows = await app.get(BookStore).list({
        owner: account,
        endingBefore: has('expiring') ? new Date(Date.now() + 7 * DAY) : undefined,
      });
      const config = app.get(BooksConfig);
      console.log(`${rows.length} livre(s) en ligne`);
      for (const { book: b, owner } of rows)
        console.log(
          `  ${b.name.padEnd(30)} « ${b.title} »  ${ownerName(owner)} · ${pages(b)} · ${mb(b.bytes)} · publié le ${date(b.publishedAt)}, jusqu'au ${date(b.expiresAt)}` +
            (config.enabled ? `\n    ${config.url(b.name)}` : ''),
        );
    },
  ),
  'books:show': command('<nom|id>', 'un livre : son adresse, son auteur, ses dates, ses fichiers', async ctx => {
    const b = await findBook(ctx);
    const files = await ctx.app.get(BookStore).files(b.id);
    const kinds = new Map<string, { n: number; bytes: number }>();
    for (const f of files) {
      const k = kinds.get(f.kind) ?? { n: 0, bytes: 0 };
      kinds.set(f.kind, { n: k.n + 1, bytes: k.bytes + f.bytes });
    }
    console.log(
      [
        `« ${b.title} » (${b.lang}) — ${b.name}${ended(b) ? ' — FINI, supprimé au prochain ménage' : ''}`,
        `  adresse : ${ctx.app.get(BooksConfig).url(b.name)}`,
        `  identifiant : ${b.id}`,
        `  auteur : ${ownerName(b.owner)} (${b.ownerId})`,
        `  publié le ${ctx.date(b.publishedAt)}, en ligne jusqu'au ${ctx.date(b.expiresAt)}`,
        `  ${pages(b)}, ${mb(b.bytes)}, ${b.files} fichier(s) : ${[...kinds].map(([k, v]) => `${v.n} ${k} (${mb(v.bytes)})`).join(', ')}`,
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
      const { previews, cards } = await ctx.app.get(BookFollow).gone([b]);
      const freed = await ctx.app
        .get(BookFiles)
        .removeBook(new Logger('Livres'), b.id)
        .catch(() => null);
      await ctx.log(b.name, { book: b.id, owner: b.ownerId, title: b.title, previews, cards });
      console.log(
        (freed === null
          ? 'Livre supprimé ; ses fichiers le seront au prochain ménage (stockage injoignable).'
          : `Livre supprimé, ${mb(freed)} libérés.`) +
          (previews ? ` Aperçu retiré de ${previews} message(s) du chat.` : '') +
          (cards ? ` Carte hors ligne dans ${cards} message(s) du chat.` : ''),
      );
    },
  ),
  'books:stats': command(
    '',
    'nombre de livres en ligne, leur place, ceux qui finissent dans les 7 jours',
    async ({ app }) => {
      const r = await app.get(BookStore).stats(new Date(Date.now() + 7 * DAY));
      const config = app.get(BooksConfig);
      console.log(
        [
          `Livres publiés : ${booksStateLine(await app.get(BooksStatus).state())}`,
          `En ligne : ${r.books} livre(s) de ${r.authors} auteur(s), ${mb(r.bytes)}`,
          `Finissent dans les 7 jours : ${r.ending}`,
          `Réglages : ${config.lifetimeDays} jours, ${mb(config.maxBytes)} par livre, ${config.bookLimit} livres par compte`,
        ].join('\n'),
      );
    },
  ),
};
