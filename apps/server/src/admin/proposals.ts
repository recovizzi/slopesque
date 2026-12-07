// Admin commands: the Propositions (openspec: add-proposals-app, « Modération des propositions ») — proposals:list
// <key> lists a room's, proposals:delete <id> deletes one at any time, with its ratings and its chat line (its
// pictures freed at the next sweep); the room being played sees both go (AdminNotices).
import { count, desc, eq } from 'drizzle-orm';
import { normalizeKey } from '@slopesque/engines';
import { removeProposal } from '../activities/proposals/proposal-store.js';
import { accounts, proposalRatings, proposals } from '../db/schema.js';
import { UserError } from '../errors.js';
import { command, type Command } from './context.js';

const authorName = (name: string | null) => (name === null ? 'un ancien joueur' : name || 'sans pseudo');

export const proposalsCommands: Record<string, Command> = {
  'proposals:list': command(
    '<clé>',
    "les propositions d'un salon : id, titre, auteur, date, nombre d'avis",
    async ({ args, db, store, log, date }) => {
      const key = normalizeKey(args[0] ?? '');
      const room = key ? await store.byKey(key) : null;
      if (!room) throw new UserError('Aucun salon avec cette clé.');
      const rows = await db
        .select({ p: proposals, author: accounts.name, ratings: count(proposalRatings.accountId) })
        .from(proposals)
        .leftJoin(accounts, eq(accounts.id, proposals.authorId))
        .leftJoin(proposalRatings, eq(proposalRatings.proposalId, proposals.id))
        .where(eq(proposals.roomId, room.id))
        .groupBy(proposals.id, accounts.name)
        .orderBy(desc(proposals.id));
      console.log(`${room.key} : ${rows.length} proposition(s)`);
      for (const r of rows)
        console.log(
          `  ${String(r.p.id).padStart(6)}  « ${r.p.title} »  ${authorName(r.author)} · ${date(r.p.createdAt)} · ${r.ratings} avis`,
        );
      await log(room.key);
    },
  ),
  'proposals:delete': command(
    '<id> [--yes]',
    'supprime une proposition à tout moment (modération), avec ses avis et sa ligne du chat ; ses images libérées',
    async ({ args, confirm, db, store, log }) => {
      const id = Number(args[0]);
      const [p] = Number.isInteger(id) && id > 0 ? await db.select().from(proposals).where(eq(proposals.id, id)) : [];
      if (!p) throw new UserError('Aucune proposition avec cet identifiant.');
      const ratings = await db.$count(proposalRatings, eq(proposalRatings.proposalId, id));
      if (!(await confirm(`Supprimer la proposition « ${p.title} » (${ratings} avis) et sa ligne du chat ?`))) {
        console.log('Annulé.');
        return;
      }
      const gone = await removeProposal(db, id);
      if (!gone) throw new UserError('Aucune proposition avec cet identifiant.');
      await store.notify({ type: 'proposal-removed', roomId: gone.roomId, id });
      if (gone.messageId !== null)
        await store.notify({ type: 'message-removed', roomId: gone.roomId, id: gone.messageId });
      await log(String(id), { room: p.roomId, author: p.authorId, title: p.title, ratings });
      console.log('Proposition supprimée, avec ses avis et sa ligne du chat.');
    },
  ),
};
