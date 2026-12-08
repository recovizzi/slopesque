// The Propositions (openspec: add-proposals-app), against the built server (dist/): published (a title required, 200
// per room, the `proposals` rate), read in full and by pages in both orders, rated; rule 4 on every path — the list, a
// proposition read, the rating's answer, the `added` / `edited` / `rated` events each player gets — never the others'
// average before my own rating; the CSV export, the deliberate exception (every average and count).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PROPOSALS_PER_ROOM,
  type ProposalCardView,
  type ProposalEvent,
  type ProposalExportRow,
  type ProposalRating,
  type ProposalView,
} from '@slopesque/shared';
import { dbUp, startServer, type Server } from './support/server.js';
import { upload } from './support/media.js';
import { at, doc, media, p, t } from './support/richtext-fixtures.js';
import { proposals } from './support/proposals.js';

let srv: Server;
const { room, publish, refusal, value, nextProposal } = proposals(() => srv);
const sql = () => srv.db;

type Page = { items: ProposalCardView[]; more: boolean; total: number };
/** What a player who has not rated sees: the count, nothing of the others. */
const unrated = (count: number): ProposalRating => ({ count, mine: null, othersAverage: null, othersCount: null });
const isRated =
  (id: number) =>
  (e: ProposalEvent): e is Extract<ProposalEvent, { type: 'rated' }> =>
    e.type === 'rated' && e.id === id;
const isCard =
  (type: 'added' | 'edited', id: number | null) =>
  (e: ProposalEvent): e is Extract<ProposalEvent, { type: 'added' | 'edited' }> =>
    e.type === type && (id === null || e.card.id === id);

describe.skipIf(!dbUp)('Propositions', () => {
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('a proposition published: its card for everyone at once, read in full by anyone', async () => {
    const {
      players: [a, b],
    } = await room('Léa', 'Hugo');
    const img = await upload(a, 'proposal');
    const added = nextProposal(b.s, isCard('added', null));
    const id = await publish(
      a,
      doc('Des tapis de table', p(t('Un tapis '), at(b.id, 'Hug')), media('image', img.id), p(t('suite'))),
    );
    const card = (await added).card;
    expect(card).toMatchObject({ id, author: a.id, editedAt: null, title: 'Des tapis de table', rating: unrated(0) });
    expect(card.cardBlocks).toEqual([p(t('Un tapis '), at(b.id, 'Hugo')), p(t('suite'))]);
    expect(card.thumbnail).toEqual({ src: `${srv.URL}/media/${img.id}`, animated: false });
    expect(card.pictures).toEqual({}); // its first lines show no picture
    expect(card.mentions).toEqual([{ id: b.id, at: expect.any(Number), len: 5 }]);
    const full = await value<ProposalView>(b, 'proposal:get', { id });
    expect(full).toMatchObject({ id, author: a.id, rating: unrated(0) });
    expect(full.doc.content).toHaveLength(3);
    expect(full.pictures[img.id]).toMatchObject({ src: `${srv.URL}/media/${img.id}`, w: 64, h: 48, animated: false });
    // another room's player never reads it
    const {
      players: [c],
    } = await room('Tom');
    expect(await refusal(c, 'proposal:get', { id })).toBe("Cette proposition n'est plus disponible.");
  });

  it('refuses a proposition without a title, an empty one, a missing picture, @everyone', async () => {
    const {
      players: [a],
    } = await room('Léa');
    expect(await refusal(a, 'proposal:post', { doc: doc('   ', p(t('sans titre'))) })).toBe(
      'Donne un titre à ta proposition.',
    );
    expect(await refusal(a, 'proposal:post', { doc: doc('Vide', p()) })).toBe('Le document est vide.');
    expect(
      await refusal(a, 'proposal:post', { doc: doc('Ici', p(t('x')), media('image', (await upload(a, 'chat')).id)) }),
    ).toBe("Une image du document n'est plus disponible : remplace-la.");
    expect(
      await refusal(a, 'proposal:post', {
        doc: doc('Tous', p({ type: 'mention', attrs: { id: 'everyone', label: 'everyone' } })),
      }),
    ).toBe('@everyone et @activity ne sont pas permis ici.');
  });

  it('refuses the 201st proposition of a room', async () => {
    const {
      id: roomId,
      players: [, ines],
    } = await room('Léa', 'Inès');
    await sql()`insert into proposals (room_id, title, data) select ${roomId}, 'ancienne', ${sql().json({ doc: doc('ancienne', p(t('x'))) })}
      from generate_series(1, ${PROPOSALS_PER_ROOM - 1})`;
    await publish(ines, doc('La 200e', p(t('x'))));
    expect(await refusal(ines, 'proposal:post', { doc: doc('La 201e', p(t('x'))) })).toBe(
      'Ce salon a atteint 200 propositions.',
    );
  });

  it('refuses too many propositions at once: 6 published or edited in 10 minutes', async () => {
    const {
      players: [b],
    } = await room('Max');
    for (let i = 0; i < 6; i++) await publish(b, doc(`n° ${i}`, p(t('x'))));
    expect(await refusal(b, 'proposal:post', { doc: doc('une de trop', p(t('x'))) })).toBe(
      'Doucement : trop de propositions.',
    );
  });

  /** Léa's proposition, rated 8 by Hugo then 4 by Max (the others' average, for Léa and for the two, is read after). */
  const sortie = async () => {
    const {
      players: [lea, hugo, max],
    } = await room('Léa', 'Hugo', 'Max');
    const id = await publish(lea, doc('Une sortie', p(t('au cinéma'))));
    await value(hugo, 'proposal:rate', { id, value: 8 });
    await value(max, 'proposal:rate', { id, value: 4 });
    return { lea: lea!, hugo: hugo!, max: max!, id };
  };

  it('rule 4: the others’ average only once I rated; the count for everyone, in the events too', async () => {
    const {
      players: [lea, hugo, max],
    } = await room('Léa', 'Hugo', 'Max');
    const id = await publish(lea, doc('Une sortie', p(t('au cinéma'))));
    // Hugo rates 8: alone, no others; Léa and Max hear the count only
    const toLea = nextProposal(lea.s, isRated(id)),
      toMax = nextProposal(max.s, isRated(id));
    expect(await value(hugo, 'proposal:rate', { id, value: 8 })).toEqual({
      count: 1,
      mine: 8,
      othersAverage: null,
      othersCount: 0,
    });
    expect((await toLea).rating).toEqual(unrated(1));
    expect((await toMax).rating).toEqual(unrated(1));
    // Max rates 4: he sees Hugo's 8; Hugo sees Max's 4; Léa still nothing but the count
    const toHugo = nextProposal(hugo.s, isRated(id)),
      toLea2 = nextProposal(lea.s, isRated(id));
    expect(await value(max, 'proposal:rate', { id, value: 4 })).toEqual({
      count: 2,
      mine: 4,
      othersAverage: 8,
      othersCount: 1,
    });
    expect((await toHugo).rating).toEqual({ count: 2, mine: 8, othersAverage: 4, othersCount: 1 });
    expect((await toLea2).rating).toEqual(unrated(2));
  });

  it('rule 4: the list and the full view, as each may see them', async () => {
    const { lea, hugo, max, id } = await sortie();
    const listOf = async (pl: typeof lea) =>
      (await value<Page>(pl, 'proposal:list', { sort: 'date', offset: null })).items.find(c => c.id === id)!.rating;
    expect(await listOf(lea)).toEqual(unrated(2));
    expect(await listOf(hugo)).toEqual({ count: 2, mine: 8, othersAverage: 4, othersCount: 1 });
    expect((await value<ProposalView>(lea, 'proposal:get', { id })).rating).toEqual(unrated(2));
    expect((await value<ProposalView>(max, 'proposal:get', { id })).rating).toEqual({
      count: 2,
      mine: 4,
      othersAverage: 8,
      othersCount: 1,
    });
  });

  it('rule 4: an edit sends each player’s card with his own view of the ratings', async () => {
    const { lea, hugo, id } = await sortie();
    const edLea = nextProposal(lea.s, isCard('edited', id)),
      edHugo = nextProposal(hugo.s, isCard('edited', id));
    expect(await value(lea, 'proposal:edit', { id, doc: doc('Une sortie', p(t('au cinéma, samedi'))) })).toBeNull();
    expect((await edLea).card.rating).toEqual(unrated(2));
    expect((await edHugo).card.rating).toEqual({ count: 2, mine: 8, othersAverage: 4, othersCount: 1 });
  });

  it('rule 4: rating my own proposition shows the others’ 6; changing my mind is accepted; a bad value refused', async () => {
    const { lea, id } = await sortie();
    expect(await value(lea, 'proposal:rate', { id, value: 9 })).toEqual({
      count: 3,
      mine: 9,
      othersAverage: 6,
      othersCount: 2,
    });
    expect(await value(lea, 'proposal:rate', { id, value: 0 })).toEqual({
      count: 3,
      mine: 0,
      othersAverage: 6,
      othersCount: 2,
    });
    expect(await refusal(lea, 'proposal:rate', { id, value: 11 })).toBe('Demande invalide.');
    expect(await refusal(lea, 'proposal:rate', { id, value: 2.5 })).toBe('Demande invalide.');
  });

  it('the CSV export: every average and count, rated by me or not; my rating; text, images, links', async () => {
    const {
      players: [lea, hugo],
    } = await room('Léa', 'Hugo');
    const link = {
      type: 'text' as const,
      text: 'ici',
      marks: [{ type: 'link' as const, attrs: { href: 'https://a.fr' } }],
    };
    const first = await publish(lea, doc('Un jeu', p(t('Voir '), link), media('gif', null)));
    const second = await publish(lea, doc('Un film', p(t('Ce soir'))));
    await value(hugo, 'proposal:rate', { id: first, value: 6 });
    await value(hugo, 'proposal:rate', { id: second, value: 3 });
    await value(lea, 'proposal:rate', { id: second, value: 10 });
    const { rows } = await value<{ rows: ProposalExportRow[] }>(lea, 'proposal:export', {});
    expect(rows.map(r => r.id)).toEqual([second, first]);
    expect(rows[0]).toMatchObject({
      title: 'Un film',
      author: lea.id,
      count: 2,
      average: 6.5,
      mine: 10,
      text: 'Ce soir',
    });
    expect(rows[1]).toEqual({
      id: first,
      title: 'Un jeu',
      author: lea.id,
      at: expect.any(Number),
      editedAt: null,
      text: 'Voir ici',
      imageCount: 1,
      links: ['https://a.fr'],
      count: 1,
      average: 6, // not rated by Léa: the exception (decision 11)
      mine: null,
    });
  });

  it('pages of 20, by date or « Par couronnes » (my rated ones by average, then the others by date)', async () => {
    const {
      id: roomId,
      players: [lea, hugo, max],
    } = await room('Léa', 'Hugo', 'Max');
    await sql()`insert into proposals (room_id, title, data, created_at)
      select ${roomId}, 'ancienne ' || n, ${sql().json({ doc: doc('x', p(t('x'))) })}, now() - make_interval(days => n)
      from generate_series(1, 24) n`;
    const a = await publish(lea, doc('A', p(t('a')))),
      b = await publish(lea, doc('B', p(t('b')))),
      c = await publish(lea, doc('C', p(t('c'))));
    await value(hugo, 'proposal:rate', { id: a, value: 8 });
    await value(hugo, 'proposal:rate', { id: b, value: 6 });
    await value(max, 'proposal:rate', { id: c, value: 9 });
    const page = (pl: typeof lea, sort: 'date' | 'crowns', offset: number | null) =>
      value<Page>(pl, 'proposal:list', { sort, offset });
    const first = await page(hugo, 'date', null);
    expect(first.items).toHaveLength(20);
    expect(first.more).toBe(true);
    expect(first.total).toBe(27);
    expect(first.items.slice(0, 3).map(x => x.id)).toEqual([c, b, a]);
    const rest = await page(hugo, 'date', 20);
    expect(rest).toMatchObject({ more: false, total: 27 });
    expect(rest.items).toHaveLength(7);
    expect(new Set([...first.items, ...rest.items].map(x => x.id)).size).toBe(27);
    // Hugo rated A (8) and B (6), not C (9): A, B, then C and the others by date — C's average never lifts it
    const crowns = await page(hugo, 'crowns', null);
    expect(crowns.items.slice(0, 3).map(x => x.id)).toEqual([a, b, c]);
    expect(crowns.items[2]!.rating).toEqual(unrated(1));
    expect((await page(hugo, 'crowns', 20)).items).toHaveLength(7);
    // Léa rated nothing: « Par couronnes » is the order by date
    expect((await page(lea, 'crowns', null)).items.map(x => x.id)).toEqual(first.items.map(x => x.id));
  });
});
