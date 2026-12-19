// Admin commands: the accounts (accounts:find, accounts:show, accounts:reset-code, accounts:delete).
import { newCode, normalizeKey } from '@slopesque/engines';
import { eq, sql } from 'drizzle-orm';
import type { Db } from '../db/db.module.js';
import { BookPreviews } from '../books/book-previews.js';
import { accounts, books, messages, palmares, roomMembers } from '../db/schema.js';
import { UserError } from '../errors.js';
import { command, type Command } from './context.js';

/** The account of this uuid (none for a missing or malformed one). */
const accountById = async (db: Db, id: string | undefined) =>
  id ? await db.query.accounts.findFirst({ where: eq(accounts.id, id) }).catch(() => undefined) : undefined;

export const accountCommands: Record<string, Command> = {
  'accounts:find': command(
    '[--name …] [--room XXXX-XXXX] [--seen-after AAAA-MM-JJ]',
    'comptes correspondants (uuid, pseudos, salons, dates), jamais de code',
    async ({ str, accts, log, date }) => {
      const seen = str('seen-after');
      const list = await accts.search({
        name: str('name'),
        roomKey: str('room') ? (normalizeKey(str('room')!) ?? str('room')) : undefined,
        seenAfter: seen ? new Date(seen) : undefined,
      });
      if (!list.length) console.log('Aucun compte ne correspond.');
      for (const a of list) {
        console.log(
          `${a.id}  ${a.name}${a.past ? ` (avant : ${a.past})` : ''}\n` +
            `    salons : ${a.rooms ?? '—'} · créé ${date(a.created_at)} · vu ${date(a.last_seen_at)}`,
        );
      }
      await log(null, { name: str('name'), room: str('room'), seenAfter: seen });
    },
  ),
  'accounts:show': command('<uuid>', "le détail d'un compte", async ({ args, db, date }) => {
    const a = await accountById(db, args[0]);
    if (!a) throw new UserError('Aucun compte avec cet uuid.');
    console.log(
      `${a.id}\n  pseudo : ${a.name}\n  couleur : ${a.hue ?? 'par défaut'}\n` +
        `  salons enregistrés : ${a.rooms.map(r => r.key).join(', ') || '—'}\n` +
        `  créé : ${date(a.createdAt)}\n  vu : ${date(a.lastSeenAt)}`,
    );
  }),
  'accounts:reset-code': command(
    '<uuid> [--yes]',
    "donne au compte un code tiré au hasard, affiché une seule fois ; l'ancien est retiré",
    async ({ args, confirm, db, store, accts, log }) => {
      const a = await accountById(db, args[0]);
      if (!a) throw new UserError('Aucun compte avec cet uuid.');
      if (!(await confirm(`Donner un nouveau code au compte ${a.name} (${a.id}) ? L'ancien ne marchera plus.`))) {
        console.log('Annulé.');
        return;
      }
      const fresh = newCode();
      await accts.resetCode(a.id, fresh);
      await store.notify({ type: 'code-reset', accountId: a.id });
      await log(a.id);
      console.log(`Nouveau code de ${a.name} (affiché une seule fois, à transmettre) :\n\n    ${fresh}\n`);
    },
  ),
  'accounts:delete': command(
    '<uuid> | --code XXXX-XXXX-XXXX-XXXX [--yes]',
    'efface un joueur et tout ce qui le concerne : compte, places dans les salons, messages, palmarès, livres publiés (définitif)',
    async ({ args, str, confirm, app, db, store, accts, log }) => {
      const code = str('code');
      const a = code ? await accts.byCode(code) : await accountById(db, args[0]);
      if (!a)
        throw new UserError(
          code ? 'Aucun compte avec ce code.' : 'Aucun compte avec cet uuid (ou --code XXXX-XXXX-XXXX-XXXX).',
        );
      const inRooms = (
        await db.select({ roomId: roomMembers.roomId }).from(roomMembers).where(eq(roomMembers.accountId, a.id))
      ).map(r => r.roomId);
      const ask =
        `Effacer ${a.name} (${a.id}) : son compte, ses places dans ${inRooms.length} salon(s), ` +
        `ses messages et son palmarès ? Aucune sauvegarde : c'est définitif.`;
      if (!(await confirm(ask))) {
        console.log('Annulé.');
        return;
      }
      await store.notify({ type: 'code-reset', accountId: a.id }); // his panels disconnected
      const msgs = await db.delete(messages).where(eq(messages.authorId, a.id)).returning({ id: messages.id });
      const pal = await db
        .delete(palmares)
        .where(sql`${palmares.data}->>'player' = ${a.id}`)
        .returning({ id: palmares.id });
      // his books go with the account (cascade): Slopesque's previews of their addresses with them
      const names = (await db.select({ name: books.name }).from(books).where(eq(books.ownerId, a.id))).map(b => b.name);
      await db.delete(accounts).where(eq(accounts.id, a.id)); // his places, reactions, names follow (cascade); a room he hosted has no host
      await app.get(BookPreviews).forget(names);
      for (const roomId of inRooms) await store.notify({ type: 'members-changed', roomId });
      await log(a.id, { rooms: inRooms.length, messages: msgs.length, palmares: pal.length });
      console.log(
        `${a.name} effacé : ${inRooms.length} salon(s), ${msgs.length} message(s), ` +
          `${pal.length} résultat(s) du palmarès. Sa photo part au prochain ménage (dans l'heure).`,
      );
    },
  ),
};
