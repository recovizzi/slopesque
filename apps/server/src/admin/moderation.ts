// Admin commands: moderation (credit:reset, messages:delete, media:delete).
import { and, eq, sql } from 'drizzle-orm';
import { cardDesignCards, customEmoji, messages, roomMembers, stickers } from '../db/schema.js';
import { MediaService } from '../media/media.service.js';
import { UserError } from '../errors.js';
import { command, type Command } from './context.js';

export const moderationCommands: Record<string, Command> = {
  'credit:reset': command(
    '<clé> [--account <uuid>] [--yes]',
    "remet à zéro le crédit social d'un joueur, ou de tout le salon",
    async ({ args, str, confirm, db, store, log }) => {
      const room = await store.byKey(args[0] ?? '');
      if (!room) throw new UserError('Aucun salon avec cette clé.');
      const who = str('account');
      const target = who ? `du compte ${who}` : 'de tout le salon';
      if (!(await confirm(`Remettre à zéro le crédit social ${target} ${room.key} ?`))) {
        console.log('Annulé.');
        return;
      }
      const done = await db
        .update(roomMembers)
        .set({ credit: 0 })
        .where(and(eq(roomMembers.roomId, room.id), who ? eq(roomMembers.accountId, who) : undefined))
        .returning();
      await store.notify({ type: 'members-changed', roomId: room.id });
      await log(room.key, { account: who ?? null, players: done.length });
      console.log(`Crédit social remis à zéro : ${done.length} joueur(s).`);
    },
  ),
  'messages:delete': command(
    '<id> [--yes]',
    'retire un message (modération) : « Message retiré par un admin »',
    async ({ args, confirm, db, store, log }) => {
      const id = Number(args[0]);
      const [m] = Number.isInteger(id) ? await db.select().from(messages).where(eq(messages.id, id)) : [];
      if (!m) throw new UserError('Aucun message avec cet identifiant.');
      console.log(`« ${m.text.slice(0, 120)}${m.mediaKind ? ` [${m.mediaKind}]` : ''} »`);
      if (!(await confirm('Retirer ce message ?'))) {
        console.log('Annulé.');
        return;
      }
      await db
        .update(messages)
        .set({
          kind: 'system',
          text: 'Message retiré par un admin.',
          authorId: null,
          mediaId: null,
          mediaKind: null,
          gif: null,
          data: null,
        })
        .where(eq(messages.id, id));
      await store.notify({ type: 'members-changed', roomId: m.roomId });
      await log(String(id));
      console.log('Message retiré.');
    },
  ),
  'media:delete': command(
    '<id> [--yes]',
    'retire une image, un sticker ou un emoji (modération), partout où il sert',
    async ({ args, confirm, app, db, store, log }) => {
      const row = await app.get(MediaService).get(args[0] ?? '');
      if (!row) throw new UserError('Aucune image avec cet identifiant.');
      if (!(await confirm(`Retirer cette image (${row.usage}, ${row.width} × ${row.height}) partout où elle sert ?`))) {
        console.log('Annulé.');
        return;
      }
      const affected = (
        await db.execute<{ room_id: string }>(sql`
      select distinct room_id from stickers where media_id = ${row.id}
      union select distinct room_id from custom_emoji where media_id = ${row.id}
      union select distinct room_id from room_members where photo_id = ${row.id}
      union select distinct room_id from messages where media_id = ${row.id}`)
      ).map(r => r.room_id);
      await db.delete(stickers).where(eq(stickers.mediaId, row.id));
      await db.delete(customEmoji).where(eq(customEmoji.mediaId, row.id));
      await db.delete(cardDesignCards).where(eq(cardDesignCards.mediaId, row.id)); // a card: Classique from the next deal
      await db.update(roomMembers).set({ photoId: null }).where(eq(roomMembers.photoId, row.id));
      await app.get(MediaService).discard(row.id);
      for (const roomId of affected) await store.notify({ type: 'members-changed', roomId });
      await log(row.id, { usage: row.usage });
      console.log('Image retirée.');
    },
  ),
};
