// The Propositions in Postgres (openspec: add-proposals-app, design decision 5): a room's propositions, their ratings
// (one per account), the pictures they show (proposal_media, by their document's ref). A proposition removed takes its
// ratings, its pictures' references and its chat line with it; the server and the console remove it the same way.
import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type { Proposals } from '@slopesque/engines';
import type { Db } from '../../db/db.module.js';
import { media, messages, proposalMedia, proposalRatings, proposals, type ProposalData } from '../../db/schema.js';
import type { DocPictureRef } from '../richtext/doc-prep.service.js';

export type ProposalRow = typeof proposals.$inferSelect;
export type MediaRow = typeof media.$inferSelect;

/** A proposition of this room, as stored (undefined: none, or another room's). */
export async function findProposal(db: Db, roomId: string, id: number): Promise<ProposalRow | undefined> {
  const [row] = await db
    .select()
    .from(proposals)
    .where(and(eq(proposals.id, id), eq(proposals.roomId, roomId)));
  return row;
}

/** The room's propositions: what an order reads of each (its id, when it was published). */
export function proposalTimes(db: Db, roomId: string) {
  return db
    .select({ id: proposals.id, createdAt: proposals.createdAt })
    .from(proposals)
    .where(eq(proposals.roomId, roomId));
}

/** These propositions in full (any order). */
export async function proposalRows(db: Db, ids: number[]): Promise<ProposalRow[]> {
  return ids.length ? db.select().from(proposals).where(inArray(proposals.id, ids)) : [];
}

/** The room's propositions in full, the most recent first. */
export function roomProposals(db: Db, roomId: string): Promise<ProposalRow[]> {
  return db.select().from(proposals).where(eq(proposals.roomId, roomId)).orderBy(desc(proposals.id));
}

/** The room's number of propositions. */
export const proposalCount = (db: Db, roomId: string) => db.$count(proposals, eq(proposals.roomId, roomId));

/** Each proposition's ratings (`who`: the account), by its id. */
export async function ratingsOf(db: Db, ids: number[]): Promise<Map<number, Proposals.RatingValue[]>> {
  const out = new Map<number, Proposals.RatingValue[]>(ids.map(id => [id, []]));
  if (!ids.length) return out;
  const rows = await db
    .select()
    .from(proposalRatings)
    .where(inArray(proposalRatings.proposalId, ids))
    .orderBy(asc(proposalRatings.at));
  for (const r of rows) out.get(r.proposalId)?.push({ who: r.accountId, value: r.value });
  return out;
}

/** Each proposition's stored pictures, by its id, then by its document's ref (a ref missing: its picture is gone). */
export async function picturesOf(db: Db, ids: number[]): Promise<Map<number, Map<string, MediaRow>>> {
  const out = new Map<number, Map<string, MediaRow>>(ids.map(id => [id, new Map()]));
  if (!ids.length) return out;
  const rows = await db
    .select({ p: proposalMedia, m: media })
    .from(proposalMedia)
    .innerJoin(media, eq(media.id, proposalMedia.mediaId))
    .where(inArray(proposalMedia.proposalId, ids));
  for (const { p, m } of rows) out.get(p.proposalId)?.set(p.ref, m);
  return out;
}

/** A proposition published: its row. */
export async function insertProposal(db: Db, roomId: string, authorId: string, title: string, data: ProposalData) {
  return (await db.insert(proposals).values({ roomId, authorId, title, data }).returning())[0]!;
}

/** Its pictures, as its document shows them now (the former ones forgotten: the sweep frees what nothing shows). */
export async function setPictures(db: Db, id: number, pictures: DocPictureRef[]) {
  await db.delete(proposalMedia).where(eq(proposalMedia.proposalId, id));
  if (pictures.length)
    await db.insert(proposalMedia).values(pictures.map(p => ({ proposalId: id, ref: p.ref, mediaId: p.mediaId })));
}

/** Its chat line, once written. */
export async function setLine(db: Db, id: number, messageId: number) {
  await db.update(proposals).set({ messageId }).where(eq(proposals.id, id));
}

/** Its author opened its edit now (the save is accepted 15 minutes from then). */
export async function openEdit(db: Db, id: number) {
  await db.update(proposals).set({ editOpenedAt: new Date() }).where(eq(proposals.id, id));
}

/** Its author saved it: its title and data replaced, its edit's time set; its row. */
export async function saveProposal(db: Db, id: number, title: string, data: ProposalData) {
  return (
    await db.update(proposals).set({ title, data, editedAt: new Date() }).where(eq(proposals.id, id)).returning()
  )[0]!;
}

/** My rating set (or changed): every rating of the proposition after. */
export async function rate(db: Db, id: number, accountId: string, value: number) {
  await db
    .insert(proposalRatings)
    .values({ proposalId: id, accountId, value })
    .onConflictDoUpdate({
      target: [proposalRatings.proposalId, proposalRatings.accountId],
      set: { value, at: sql`now()` },
    });
  return (await ratingsOf(db, [id])).get(id)!;
}

/** A proposition removed with its ratings, its pictures' references and its chat line: its room and its line's id
 *  (null: none left), or null when it no longer exists. */
export async function removeProposal(db: Db, id: number) {
  return db.transaction(async tx => {
    const [gone] = await tx
      .delete(proposals)
      .where(eq(proposals.id, id))
      .returning({ roomId: proposals.roomId, messageId: proposals.messageId });
    if (!gone) return null;
    if (gone.messageId !== null) await tx.delete(messages).where(eq(messages.id, gone.messageId));
    return gone;
  });
}

/** The propositions published before `before`, deleted with their chat lines (ratings and pictures' references by
 *  cascade): how many. */
export async function purgeProposals(db: Db, before: Date): Promise<number> {
  return db.transaction(async tx => {
    const gone = await tx
      .delete(proposals)
      .where(lt(proposals.createdAt, before))
      .returning({ messageId: proposals.messageId });
    const lines = gone.flatMap(g => (g.messageId === null ? [] : [g.messageId]));
    if (lines.length) await tx.delete(messages).where(inArray(messages.id, lines));
    return gone.length;
  });
}
