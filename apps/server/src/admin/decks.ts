// Admin commands: the players' creations of the Paquets de cartes app (openspec: add-decks-app: trumps, backs, robots'
// names) — decks <name> lists an account's, decks:delete <id> deletes one (its pictures freed: a deal being played keeps them; a room that showed
// it goes back to Classique at its next deal).
import { asc, eq, inArray, sql } from 'drizzle-orm';
import { cardDesignCards, cardDesigns, media } from '../db/schema.js';
import { MediaService } from '../media/media.service.js';
import { UserError } from '../errors.js';
import { command, type Command } from './context.js';

const KIND = { trumps: 'atouts', back: 'dos', bots: 'noms de robots' } as Record<string, string>;
const ko = (b: number) => `${(b / 1024).toFixed(1)} Ko`;

export const decksCommands: Record<string, Command> = {
  decks: command(
    '<nom>',
    'les créations (atouts, dos, noms de robots) de Paquets de cartes des comptes de ce pseudo : id, nom, images, poids (des noms : les noms)',
    async ({ args, accts, db, log, date }) => {
      const name = args.join(' ').trim();
      if (!name) throw new UserError('Donne un pseudo : decks <nom>.');
      const found = await accts.search({ name });
      if (!found.length) console.log('Aucun compte ne correspond.');
      for (const a of found) {
        const rows = await db
          .select({
            d: cardDesigns,
            cards: sql<number>`count(${cardDesignCards.card})::int`,
            bytes: sql<number>`coalesce(sum(${media.bytes} + coalesce(${media.fullBytes}, 0) + coalesce(${media.stillBytes}, 0)), 0)::int`,
          })
          .from(cardDesigns)
          .leftJoin(cardDesignCards, eq(cardDesignCards.designId, cardDesigns.id))
          .leftJoin(media, eq(media.id, cardDesignCards.mediaId))
          .where(eq(cardDesigns.ownerId, a.id))
          .groupBy(cardDesigns.id)
          .orderBy(asc(cardDesigns.createdAt));
        console.log(`${a.id}  ${a.name} : ${rows.length} création(s)`);
        for (const r of rows) {
          const what = r.d.names ? r.d.names.join(', ') : `${r.cards} image(s), ${ko(r.bytes)}`;
          console.log(
            `    ${r.d.id}  ${KIND[r.d.kind] ?? r.d.kind}  « ${r.d.name} »  ${what} · ${date(r.d.createdAt)}`,
          );
        }
      }
      await log(null, { name });
    },
  ),
  'decks:delete': command(
    '<id> [--yes]',
    'supprime une création de Paquets de cartes ; les salons qui la montraient reprennent le Classique',
    async ({ args, confirm, app, db, log }) => {
      const [d] = args[0]
        ? await db
            .select()
            .from(cardDesigns)
            .where(eq(cardDesigns.id, args[0]))
            .catch(() => [])
        : [];
      if (!d) throw new UserError('Aucune création avec cet identifiant.');
      if (!(await confirm(`Supprimer la création « ${d.name} » (${KIND[d.kind] ?? d.kind}) ?`))) {
        console.log('Annulé.');
        return;
      }
      const cards = await db
        .select()
        .from(cardDesignCards)
        .where(inArray(cardDesignCards.designId, [d.id]));
      await db.delete(cardDesigns).where(eq(cardDesigns.id, d.id));
      await app.get(MediaService).cards(
        cards.map(c => c.mediaId),
        true,
      );
      await log(d.id, { owner: d.ownerId, kind: d.kind, name: d.name });
      console.log('Création supprimée : les salons qui la montraient reprennent le Classique à leur prochaine donne.');
    },
  ),
};
