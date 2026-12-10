// The players' creations of the Paquets de cartes app (openspec: add-decks-app): trump sets, card backs and sets of
// robots' names, kept with the account (10 at most together: DECK_LIMIT), their pictures (usage « card », media/card.ts). A picture freed
// (replaced, taken off, its creation deleted) lives 6 hours more: a deal that shows it keeps it (MediaService.cards).
// The rooms learn what changed by the listeners (a creation gone: cards/look.service.ts).
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { BotNames } from '@slopesque/engines';
import {
  DECK_LIMIT,
  TRUMP_CARDS,
  type CardCrop,
  type CardShape,
  type DeckKind,
  type DeckView,
} from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { cardDesignCards, cardDesigns, media } from '../db/schema.js';
import { UserError } from '../errors.js';
import { Listeners } from '../listeners.js';
import { MediaService } from '../media/media.service.js';
import { cardOf, type DesignRow, type PictureRow } from './pictures.js';

const FULL =
  'Dix créations au plus (atouts, dos et noms de robots ensemble) : supprimes-en une pour en créer une autre.';
const NAMES = `Dix noms remplis et tous différents (${BotNames.MAX} caractères au plus).`;

/** A set of robots' names as it is kept (cleaned), or refused as the panel would say it. */
function botNames(names: readonly string[]) {
  if (!BotNames.valid(names)) throw new UserError(NAMES);
  return names.map(BotNames.clean);
}
const GONE = 'Cette création n’existe plus.';

@Injectable()
export class DecksService {
  /** What runs when creations are deleted (their ids): the rooms that show one go back to Classique. */
  private readonly gone = new Listeners<[ids: string[]]>('decks gone');
  private readonly changed = new Listeners<[id: string]>('deck changed');

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly media: MediaService,
  ) {}

  onGone(f: (ids: string[]) => Promise<void>) {
    this.gone.add(f);
  }
  /** What runs when a creation changes (its id): a room showing it outside a deal shows the change at once. */
  onChanged(f: (id: string) => Promise<void>) {
    this.changed.add(f);
  }

  /** A creation inserted, then the owner's creations counted: past DECK_LIMIT it is refused and nothing is kept (two
   *  inserted at once cannot both pass). `more` writes what goes with it in the same transaction. Its id. */
  private insertWithinLimit(
    values: typeof cardDesigns.$inferInsert,
    more: (tx: Parameters<Parameters<Db['transaction']>[0]>[0], designId: string) => Promise<void>,
  ) {
    return this.db.transaction(async tx => {
      const [row] = await tx.insert(cardDesigns).values(values).returning();
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(cardDesigns)
        .where(eq(cardDesigns.ownerId, values.ownerId));
      if (n > DECK_LIMIT) throw new UserError(FULL);
      await more(tx, row!.id);
      return row!.id;
    });
  }

  /** My creations, oldest first (the app lays them out in this order). */
  async list(owner: string): Promise<DeckView[]> {
    const rows = await this.db
      .select()
      .from(cardDesigns)
      .where(eq(cardDesigns.ownerId, owner))
      .orderBy(asc(cardDesigns.createdAt));
    const pictures = await this.pictures(rows.map(r => r.id));
    return rows.map(r => this.view(r, pictures.get(r.id) ?? []));
  }

  /** A new creation (10 at most: inserted, counted, refused past it — two at once too); a back with its picture, a set
   *  of robots' names with its names. */
  async create(
    owner: string,
    kind: DeckKind,
    name: string,
    back: { mediaId: string; bordered: boolean; mirrored: boolean } | null,
    names: readonly string[] | null = null,
  ): Promise<DeckView> {
    if (kind === 'back' && !back) throw new UserError('Un dos a besoin d’une image.');
    if (kind === 'bots' && !names) throw new UserError(NAMES);
    const kept = kind === 'bots' ? botNames(names!) : null;
    const picture = kind === 'back' && back ? await this.media.picture(back.mediaId, 'card') : null;
    const id = await this.insertWithinLimit(
      { ownerId: owner, kind, name, bordered: back?.bordered ?? true, mirrored: back?.mirrored ?? false, names: kept },
      async (tx, designId) => {
        if (picture) await tx.insert(cardDesignCards).values({ designId, card: 0, mediaId: picture.id });
      },
    );
    if (picture) await this.media.cards([picture.id], false);
    return this.get(owner, id);
  }

  async rename(owner: string, id: string, name: string) {
    await this.mine(owner, id);
    await this.touch(id, { name });
    return this.get(owner, id);
  }

  /** A card's picture (an upload of deck:get-ticket), or the Classique look again (null). */
  async setCard(owner: string, id: string, card: number, mediaId: string | null) {
    const d = await this.mine(owner, id);
    if (d.kind === 'bots') throw new UserError('Un jeu de noms n’a pas d’image.');
    if (d.kind === 'back' && card !== 0) throw new UserError('Un dos n’a qu’une image.');
    if (d.kind === 'back' && !mediaId) throw new UserError('Un dos garde toujours une image.');
    const [old] = await this.db
      .select()
      .from(cardDesignCards)
      .where(and(eq(cardDesignCards.designId, id), eq(cardDesignCards.card, card)));
    if (mediaId) {
      const m = await this.media.picture(mediaId, 'card');
      await this.db
        .insert(cardDesignCards)
        .values({ designId: id, card, mediaId: m.id })
        .onConflictDoUpdate({ target: [cardDesignCards.designId, cardDesignCards.card], set: { mediaId: m.id } });
      await this.media.cards([m.id], false);
    } else
      await this.db
        .delete(cardDesignCards)
        .where(and(eq(cardDesignCards.designId, id), eq(cardDesignCards.card, card)));
    if (old && old.mediaId !== mediaId) await this.media.cards([old.mediaId], true);
    await this.touch(id);
    return this.get(owner, id);
  }

  /** Two cards of a trump set swap their pictures (one of them may have none). */
  async swap(owner: string, id: string, a: number, b: number) {
    const d = await this.mine(owner, id);
    if (d.kind !== 'trumps' || a === b) return this.get(owner, id);
    await this.db.transaction(async tx => {
      const rows = await tx
        .select()
        .from(cardDesignCards)
        .where(and(eq(cardDesignCards.designId, id), inArray(cardDesignCards.card, [a, b])));
      await tx
        .delete(cardDesignCards)
        .where(and(eq(cardDesignCards.designId, id), inArray(cardDesignCards.card, [a, b])));
      const moved = rows.map(r => ({ designId: id, card: r.card === a ? b : a, mediaId: r.mediaId }));
      if (moved.length) await tx.insert(cardDesignCards).values(moved);
    });
    await this.touch(id);
    return this.get(owner, id);
  }

  /** A back's options. */
  async back(owner: string, id: string, bordered: boolean, mirrored: boolean) {
    const d = await this.mine(owner, id);
    if (d.kind !== 'back') throw new UserError('Seul un dos a ces options.');
    await this.touch(id, { bordered, mirrored });
    return this.get(owner, id);
  }

  /** A set of robots' names: its 10 names, in their order. */
  async names(owner: string, id: string, names: readonly string[]) {
    const d = await this.mine(owner, id);
    if (d.kind !== 'bots') throw new UserError('Seul un jeu de noms de robots a des noms.');
    await this.touch(id, { names: botNames(names) });
    return this.get(owner, id);
  }

  /** A copy, « <nom> (copie) »: one more creation, the same pictures (no byte more). */
  async duplicate(owner: string, id: string) {
    const d = await this.mine(owner, id);
    const name = `${d.name.slice(0, 24)} (copie)`;
    const copy = await this.insertWithinLimit(
      { ownerId: owner, kind: d.kind, name, bordered: d.bordered, mirrored: d.mirrored, names: d.names },
      async (tx, designId) => {
        const cards = await tx.select().from(cardDesignCards).where(eq(cardDesignCards.designId, id));
        if (cards.length)
          await tx.insert(cardDesignCards).values(cards.map(c => ({ designId, card: c.card, mediaId: c.mediaId })));
      },
    );
    return this.get(owner, copy);
  }

  /** Deletes a creation (mine; `owner` null: the admin's): its pictures freed, the rooms told. */
  async remove(owner: string | null, id: string) {
    const d = owner ? await this.mine(owner, id) : await this.row(id);
    if (!d) throw new UserError(GONE);
    const cards = await this.db.select().from(cardDesignCards).where(eq(cardDesignCards.designId, id));
    await this.db.delete(cardDesigns).where(eq(cardDesigns.id, id));
    await this.media.cards(
      cards.map(c => c.mediaId),
      true,
    );
    await this.gone.call([id]);
    return d;
  }

  /** An upload ticket for a card's picture. */
  ticket(owner: string, shape: CardShape, crop: CardCrop | null) {
    return this.media.ticket(owner, 'card', { shape, crop });
  }

  /** One of my creations, as the app shows it. */
  async get(owner: string, id: string): Promise<DeckView> {
    const d = await this.mine(owner, id);
    return this.view(d, (await this.pictures([id])).get(id) ?? []);
  }

  /** The pictures of these creations, by creation. */
  async pictures(ids: string[]) {
    const out = new Map<string, PictureRow[]>();
    if (!ids.length) return out;
    const rows = await this.db
      .select({ designId: cardDesignCards.designId, card: cardDesignCards.card, m: media })
      .from(cardDesignCards)
      .innerJoin(media, eq(media.id, cardDesignCards.mediaId))
      .where(inArray(cardDesignCards.designId, ids));
    for (const r of rows) out.set(r.designId, [...(out.get(r.designId) ?? []), r]);
    return out;
  }

  private view(d: DesignRow, pictures: PictureRow[]): DeckView {
    const url = (id: string) => this.media.url(id);
    return {
      id: d.id,
      kind: d.kind as DeckKind,
      name: d.name,
      bordered: d.bordered,
      mirrored: d.mirrored,
      cards: Object.fromEntries(
        pictures.filter(p => p.card >= 0 && p.card < TRUMP_CARDS).map(p => [String(p.card), cardOf(p.m, url)]),
      ),
      names: d.kind === 'bots' ? (d.names ?? null) : null,
      createdAt: d.createdAt.getTime(),
      updatedAt: d.updatedAt.getTime(),
    };
  }

  async row(id: string) {
    const [d] = await this.db.select().from(cardDesigns).where(eq(cardDesigns.id, id));
    return d ?? null;
  }
  private async mine(owner: string, id: string) {
    const d = await this.row(id);
    if (!d || d.ownerId !== owner) throw new UserError(GONE);
    return d;
  }
  private async touch(id: string, set: Partial<Pick<DesignRow, 'name' | 'bordered' | 'mirrored' | 'names'>> = {}) {
    await this.db
      .update(cardDesigns)
      .set({ ...set, updatedAt: new Date() })
      .where(eq(cardDesigns.id, id));
    await this.changed.call(id);
  }
}
